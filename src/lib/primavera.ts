/**
 * Creates each sale's invoice and each refund's credit note in Cegid Primavera.
 * An issued invoice can't be deleted, so a line is never sent twice by itself:
 * it is marked before sending, and if the outcome is unclear a person looks in
 * Primavera and decides. Setup and open points: docs/PRIMAVERA.md.
 */
import { audit } from "./audit";
import { ecbRates, type EuroRate } from "./ecb";
import { invoicingToday, readExports, recordExport, salesDays, saveNumbers, type DailySales, type RefundLine, type SaleLine } from "./invoicing";
import { mutateJson, readJson, serial } from "./jsonfile";
import { connect, connectionProblem, Refused, type Created } from "./primavera-client";
import type { PrimaveraSettings } from "./primavera-settings";
import { changeSettings, getSettings } from "./settings";
import { listOrders } from "./store";

export type Line = { kind: "sale"; day: string; line: SaleLine } | { kind: "refund"; day: string; line: RefundLine; sale?: SaleLine };

export interface Sent {
  state: "sending" | "sent" | "refused" | "check";
  at: string;
  note?: string;
  created?: Created;
}
const FILE = "primavera.json";
export const readSent = () => readJson<Record<string, Sent>>(FILE, {});
const mark = (id: string, s: Omit<Sent, "at">) => mutateJson<Record<string, Sent>, void>(FILE, {}, (all) => void (all[id] = { ...s, at: new Date().toISOString() }));

const cents = (n: number) => Math.round(n * 100) / 100;

/** Codes that must be filled in before anything can be sent. */
export function setupProblem(p: PrimaveraSettings): string | null {
  const missing = ([["saleType", "document type for sales"], ["refundType", "document type for refunds"], ["series", "series"], ["customer", "general customer"], ["blueprint", "Trip Blueprint article"], ["assisted", "Assisted Booking article"]] as const).filter(([k]) => !p[k]).map(([, name]) => name);
  return missing.length ? `Fill in under Settings: ${missing.join(", ")}.` : null;
}

/** Builds the document, or throws what is missing. */
export function toDocument(l: Line, p: PrimaveraSettings, sent: Record<string, Sent>, rate?: EuroRate): Record<string, unknown> {
  const { line } = l;
  const sale = l.kind === "sale" ? l.line : l.sale;
  if (!sale) throw new Error("The sale this refund belongs to wasn't found.");
  if (line.vatTreatment === "not_registered") throw new Error("Sold while Settings had no VAT number, so invoice it by hand.");
  const vatCode = p.vatCodes[line.vatTreatment];
  if (!vatCode) throw new Error("Its kind of VAT has no Primavera code in Settings.");
  const notes = [`Travelfolio ${line.id}, ${line.bookingReference}`];
  let currency = {};
  if (line.currency !== "EUR") {
    if (p.rand === "wait") throw new Error("Sales in other currencies wait until Settings says how Primavera writes exchange rates.");
    if (!rate) throw new Error("There is no exchange rate for this sale.");
    currency = { Moeda: line.currency, Cambio: p.rand === "rand_per_euro" ? rate.perEuro : Number((1 / rate.perEuro).toFixed(8)) };
    const eur = (n: number) => cents(n / rate.perEuro).toFixed(2);
    // The rate, the taxable value and the VAT have to be on the invoice in euros.
    notes.push(`1 EUR = ${rate.perEuro} ${line.currency} (BCE ${rate.date}). Valor tributável ${eur(line.net)} EUR, IVA ${eur(line.vat)} EUR`);
  }
  let original = {};
  if (l.kind === "refund") {
    const invoice = sent[sale.id]?.created;
    if (!invoice) throw new Error("The sale wasn't invoiced through this connection, so make this credit note by hand.");
    original = { RefTipoDocOrig: invoice.type, RefSerieDocOrig: invoice.series, RefDocOrig: String(invoice.number), MotivoEmissao: l.line.reason.slice(0, 100) };
  }
  return {
    Tipodoc: l.kind === "sale" ? p.saleType : p.refundType, Serie: p.series, TipoEntidade: "C", Entidade: p.customer, DataDoc: invoicingToday(),
    Nome: sale.customerName, Morada: sale.customerAddress, NumContribuinte: sale.customerTaxNumber, Pais: sale.customerCountry,
    NomeFac: sale.customerName, MoradaFac: sale.customerAddress, NumContribuinteFac: sale.customerTaxNumber, PaisFac: sale.customerCountry,
    ...(p.payment && { ModoPag: p.payment }), ...currency, ...original, Referencia: line.id, Observacoes: notes.join(". "),
    Linhas: [{
      Artigo: sale.description.includes("Assisted") ? p.assisted : p.blueprint, Descricao: sale.description, Quantidade: 1,
      // More decimals than the rounded amount, so Primavera's own total comes to what was paid.
      PrecUnit: Number((line.total / (1 + line.vatRate / 100)).toFixed(6)), CodIva: vatCode, TaxaIva: line.vatRate,
    }],
  };
}

/** Finished days' lines that still need a document, oldest first, sales before refunds. */
export function waiting(days: DailySales[], numbered: Set<string>, from: string): Line[] {
  const sales = new Map(days.flatMap((d) => d.sales.map((s) => [s.id, s] as const)));
  return days.filter((d) => d.date < invoicingToday() && from && d.date >= from).sort((a, b) => a.date.localeCompare(b.date)).flatMap((d): Line[] => [
    ...d.sales.map((line) => ({ kind: "sale" as const, day: d.date, line })),
    ...d.refunds.map((line) => ({ kind: "refund" as const, day: d.date, line, sale: sales.get(line.saleId) })),
  ]).filter((l) => !numbered.has(l.line.id));
}

const numberedIds = (orders: Awaited<ReturnType<typeof listOrders>>) => new Set(orders.flatMap((o) => [
  ...(o.payments ?? []).filter((p) => p.invoiceNo).map((p) => p.receiptNo), ...(o.refunds ?? []).filter((r) => r.creditNoteNo).map((r) => r.id),
]));

export async function waitingNow(live: boolean): Promise<Line[]> {
  const [orders, s] = await Promise.all([listOrders(), getSettings()]);
  return waiting(salesDays(orders, live), numberedIds(orders), live ? s.primavera.from : "2000-01-01");
}

/** Never repeats a line whose outcome is unclear, even after a crash halfway. */
const mayTry = (s?: Sent) => !s || s.state === "refused";

export interface Outcome { sent: number; problems: number }

/**
 * Sends what is waiting. Runs one at a time. Test payments go to the test
 * company, one per click, whether or not automatic sending is on.
 */
export function sendWaiting(live: boolean): Promise<Outcome> {
  return serial("primavera-run", async () => {
    const { primavera: p } = await getSettings();
    if (live && !p.on) throw new Error("Sending is switched off in Settings.");
    const problem = connectionProblem(live) ?? setupProblem(p);
    if (problem) throw new Error(problem);
    const out: Outcome = { sent: 0, problems: 0 };
    const todo = await waitingNow(live);
    const rateOf = ecbRates();
    let session: Awaited<ReturnType<typeof connect>> | undefined;
    try {
      for (const l of todo) {
        const id = l.line.id;
        const all = await readSent();
        if (!mayTry(all[id])) { out.problems++; continue; }
        let document: Record<string, unknown>;
        try {
          const rate = l.line.currency !== "EUR" && p.rand !== "wait" ? await rateOf(l.line.currency, l.kind === "sale" ? l.line.paidOn : l.sale?.paidOn ?? l.day) : undefined;
          document = toDocument(l, p, all, rate);
        } catch (e) {
          out.problems++;
          await mark(id, { state: "refused", note: (e as Error).message });
          continue;
        }
        session ??= await connect(live);
        await mark(id, { state: "sending" });
        try {
          const created = await session.create(document);
          const number = `${live ? "" : "TEST "}${created.type} ${created.series}/${created.number}`;
          const [saved] = await saveNumbers([{ id, number }]);
          const off = created.total !== undefined && Math.abs(Math.abs(created.total) - l.line.total) > 0.005;
          const note = saved.error ?? (off ? `Primavera's total is ${created.total}, but ${l.line.total} was paid. Correct ${number} there.` : undefined);
          await mark(id, { state: "sent", created, note });
          out.sent++;
          if (note) {
            // The next ones would go wrong the same way, so a person has to look first.
            out.problems++;
            if (live) await changeSettings((s) => ({ primavera: { ...s.primavera, on: false } }));
            break;
          }
        } catch (e) {
          out.problems++;
          const refused = e instanceof Refused;
          await mark(id, { state: refused ? "refused" : "check", note: refused ? e.message : `${(e as Error).message} The document may or may not exist.` });
          if (!refused) break;
        }
        if (!live) break;
      }
    } finally {
      await session?.close();
    }
    if (live) await closeDays(p.from);
    if (out.sent) await audit("system", `Primavera made ${out.sent} ${live ? "" : "test "}document${out.sent === 1 ? "" : "s"}`);
    return out;
  });
}

/** A day counts as handed over once everything in it has a number. */
async function closeDays(from: string) {
  const [orders, done] = await Promise.all([listOrders(), readExports()]);
  const numbered = numberedIds(orders);
  for (const d of salesDays(orders, true)) {
    if (d.date >= from && d.date < invoicingToday() && !done[d.date] && [...d.sales, ...d.refunds].every((l) => numbered.has(l.id))) await recordExport(d.date, "Primavera");
  }
}

/** After a person looked in Primavera and the document isn't there. */
export function allowAgain(id: string): Promise<void> {
  return serial("primavera-run", () => mutateJson<Record<string, Sent>, void>(FILE, {}, (all) => {
    if (!all[id] || !["check", "sending"].includes(all[id].state)) throw new Error("This one isn't waiting for a check.");
    all[id] = { state: "refused", at: new Date().toISOString(), note: "Not found in Primavera, so it will be sent again." };
  }));
}

/** The automatic run. Quiet while the connection isn't switched on. */
export async function sendAutomatically(): Promise<void> {
  if ((await getSettings()).primavera.on) await sendWaiting(true);
}
