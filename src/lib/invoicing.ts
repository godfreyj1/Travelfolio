/**
 * Hand-over to the invoicing system. Travelfolio only issues proofs of payment;
 * certified software issues the invoices. Every sale and refund goes out once,
 * grouped by the day we recorded it, in a plain format no vendor is tied to.
 * A finished day doesn't change, so fetching it again gives the same lines.
 */
import { createHash, timingSafeEqual } from "crypto";
import { bookingRefOf, paymentsOf, vatInside } from "./billing";
import { invoicingDay } from "./dates";
import { mutateJson, readJson } from "./jsonfile";
import { tierName } from "./payments";
import { mutateOrders } from "./store";
import { addDays } from "./trip";
import type { BillingDetails, Currency, Order, Payment, PaymentMode, Refund, VatDecision, VatTreatment } from "./types";
import { vatAt, vatOf, type VatSettings } from "./vat";

const round = (n: number) => Math.round(n * 100) / 100;

/** By when we recorded it, not when it was paid: a late payment notice then lands in a day that is still open. */
export const saleDay = (p: Payment) => invoicingDay(p.recordedAt ?? p.paidAt);
const refundDay = (r: Refund) => invoicingDay(r.settledAt ?? r.at);
export const invoicingToday = () => invoicingDay(new Date());

export interface SaleLine {
  id: string; // proof of payment number, never reused
  bookingReference: string;
  paidOn: string;
  description: string;
  quantity: number;
  currency: Currency;
  total: number; // VAT included
  vatRate: number;
  net: number;
  vat: number;
  customerName: string;
  customerEmail: string;
  customerTaxNumber: string;
  customerAddress: string;
  customerCountry: string; // ISO code
  customerIsBusiness: boolean;
  vatTreatment: VatTreatment;
  vatReason: string;
  vatNeedsChecking: boolean;
  addressCountry: string; // the proof of country; the full proof stays in Travelfolio
  internetCountry: string;
  cardCountry: string;
  euVatNumberCheck: string;
  paymentCompany: string;
  paymentReference: string;
}

export interface RefundLine {
  id: string;
  saleId: string;
  bookingReference: string;
  refundedOn: string;
  currency: Currency;
  total: number;
  vatRate: number;
  net: number;
  vat: number;
  vatTreatment: VatTreatment;
  reason: string;
}

export interface DailySales {
  date: string;
  timeZone: "Europe/Lisbon";
  test: boolean;
  sales: SaleLine[];
  refunds: RefundLine[];
}

const wanted = (mode: PaymentMode, live: boolean) => (mode === "live") === live;
const split = (total: number, rate: number) => {
  const vat = rate ? vatInside(total, rate) : 0;
  return { total, vatRate: rate, net: round(total - vat), vat };
};
const oneLine = (s = "") => s.replace(/\s*\n\s*/g, ", ");

/** Payments from before VAT was decided per sale. */
const noDecision = (p: Payment): VatDecision => ({ treatment: p.seller?.vatRate ? "portugal" : "not_registered", rate: p.seller?.vatRate ?? 0, country: "", reason: "Sold before VAT was decided per sale.", review: false, decidedAt: p.paidAt });

export function dailySales(orders: Order[], date: string, live: boolean): DailySales {
  const sales: SaleLine[] = [];
  const refunds: RefundLine[] = [];
  for (const o of orders) {
    const b = o.details?.billing;
    for (const p of paymentsOf(o)) {
      if (!wanted(p.mode, live)) continue;
      if (saleDay(p) === date) {
        const v = p.vat ?? noDecision(p);
        const pl = p.place;
        sales.push({
          id: p.receiptNo, bookingReference: bookingRefOf(o), paidOn: invoicingDay(p.paidAt), description: tierName(p.tier), quantity: 1, currency: p.currency,
          ...split(p.amount, v.rate), customerName: b?.name ?? p.customerName, customerEmail: o.details?.email ?? "", customerTaxNumber: b?.taxNumber ?? pl?.taxNumber ?? "",
          customerAddress: oneLine(b?.address ?? pl?.address), customerCountry: v.country, customerIsBusiness: pl?.business ?? false,
          vatTreatment: v.treatment, vatReason: v.reason, vatNeedsChecking: v.review, addressCountry: pl?.addressCountry ?? "", internetCountry: pl?.ipCountry ?? "", cardCountry: pl?.cardCountry ?? "", euVatNumberCheck: pl?.vatCheck?.status ?? "",
          paymentCompany: p.processor, paymentReference: p.ref,
        });
      }
      for (const r of o.refunds ?? []) {
        if (r.paymentRef !== p.ref || r.status !== "processed" || refundDay(r) !== date) continue;
        const rv = vatAt(p, r.settledAt ?? r.at) ?? noDecision(p);
        refunds.push({ id: r.id, saleId: p.receiptNo, bookingReference: bookingRefOf(o), refundedOn: date, currency: r.currency, ...split(r.amount, rv.rate), vatTreatment: rv.treatment, reason: r.reason });
      }
    }
  }
  return { date, timeZone: "Europe/Lisbon", test: !live, sales: sales.sort((a, b) => a.id.localeCompare(b.id)), refunds: refunds.sort((a, b) => a.id.localeCompare(b.id)) };
}

/** A day can be handed over once it has ended. Returns what is wrong with the date, if anything. */
export function dateProblem(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || addDays(date, 0) !== date) return "Use a date like 2027-01-31.";
  return date >= invoicingToday() ? "That day hasn't ended yet in Portuguese time, so its sales aren't complete." : null;
}

// ---- Which days have been handed over ----

export interface ExportRecord { at: string; by: string }
const EXPORTS = "invoicing-exports.json";
export const readExports = () => readJson<Record<string, ExportRecord>>(EXPORTS, {});
export const recordExport = (date: string, by: string) =>
  mutateJson<Record<string, ExportRecord>, void>(EXPORTS, {}, (all) => void (all[date] = { at: new Date().toISOString(), by }));

/** Days with sales or refunds, newest first, with totals per currency. */
export function salesDays(orders: Order[], live: boolean): DailySales[] {
  const days = new Set<string>();
  for (const o of orders) {
    for (const p of paymentsOf(o)) {
      if (!wanted(p.mode, live)) continue;
      days.add(saleDay(p));
      for (const r of o.refunds ?? []) if (r.paymentRef === p.ref && r.status === "processed") days.add(refundDay(r));
    }
  }
  return [...days].sort().reverse().map((d) => dailySales(orders, d, live));
}

export const daysWaiting = (orders: Order[], done: Record<string, ExportRecord>) =>
  salesDays(orders, true).map((d) => d.date).filter((d) => d < invoicingToday() && !done[d]);

// ---- Numbers coming back from the invoicing system ----

/** `id` is a sale's or refund's id from the daily sales. Safe to repeat. Each item succeeds or fails by itself. */
export function saveNumbers(items: Array<{ id: string; number: string }>): Promise<Array<{ id: string; orderId?: string; error?: string }>> {
  return mutateOrders((all) => {
    const sales = new Map<string, { o: Order; p: Payment }>();
    const refunds = new Map<string, { o: Order; r: Refund }>();
    const used = new Map<string, string>(); // number -> id
    for (const o of Object.values(all)) {
      if (paymentsOf(o).length) o.payments = paymentsOf(o);
      for (const p of o.payments ?? []) {
        sales.set(p.receiptNo, { o, p });
        if (p.invoiceNo) used.set(p.invoiceNo.toLowerCase(), p.receiptNo);
      }
      for (const r of o.refunds ?? []) {
        refunds.set(r.id, { o, r });
        if (r.creditNoteNo) used.set(r.creditNoteNo.toLowerCase(), r.id);
      }
    }
    return items.map(({ id, number }) => {
      const sale = sales.get(id);
      const refund = refunds.get(id);
      const o = (sale ?? refund)?.o;
      if (!o) return { id, error: "No sale or refund has this id." };
      const owner = used.get(number.toLowerCase());
      if (owner && owner !== id) return { id, error: `Number ${number} is already saved for ${owner}.` };
      used.set(number.toLowerCase(), id);
      if (sale) sale.p.invoiceNo = number;
      if (refund) refund.r.creditNoteNo = number;
      return { id, orderId: o.id };
    });
  });
}

// ---- Customers asking for their copy ----

const plain = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * Needs both the reference and the checkout email. Returns null when either is
 * wrong, so nobody can use the form to find out who has booked. New billing
 * details go on the invoice if the day is still open, else they're kept for staff.
 */
export function requestInvoice(ref: string, email: string, billing: BillingDetails, note?: string): Promise<string | null> {
  return mutateOrders((all) => {
    const mail = email.trim().toLowerCase();
    const o = Object.values(all).find((x) => paymentsOf(x).length > 0 && x.details?.email && x.details.email.toLowerCase() === mail
      && (x.bookingRef ? plain(x.bookingRef) === plain(ref) : x.id === ref.trim()));
    if (!o) return null;
    const given = Object.fromEntries(Object.entries(billing).filter(([, v]) => v)) as BillingDetails;
    const open = paymentsOf(o).every((p) => !p.invoiceNo && saleDay(p) >= invoicingToday());
    let changes = o.invoiceRequest?.status === "open" ? o.invoiceRequest.changes : undefined;
    if (Object.keys(given).length) {
      if (open) o.details = { ...o.details!, billing: { ...o.details!.billing, ...given } };
      else changes = { ...changes, ...given };
    }
    o.invoiceRequest = { requestedAt: new Date().toISOString(), status: "open", note, changes };
    return o.id;
  });
}

export async function closeRequest(orderId: string, status: "sent" | "declined"): Promise<void> {
  await mutateOrders((all) => {
    const o = Object.hasOwn(all, orderId) ? all[orderId] : null;
    if (o?.invoiceRequest?.status !== "open") throw new Error("There is no open request on this order.");
    if (status === "sent" && !paymentsOf(o).some((p) => p.invoiceNo)) throw new Error("Save the invoice number first.");
    o.invoiceRequest.status = status;
  });
}

// ---- Correcting VAT by hand ----

/**
 * Records a person's VAT decision. While the sale's day is still open it
 * replaces the first one. Afterwards the exported sale stays as it was; `late`
 * says the VAT changed, so the invoice itself has to be corrected.
 */
export function changeVat(orderId: string, paymentRef: string, to: VatTreatment, note: string, by: string, s: VatSettings): Promise<{ late: boolean }> {
  return mutateOrders((all) => {
    const o = Object.hasOwn(all, orderId) ? all[orderId] : null;
    const p = o && paymentsOf(o).find((x) => x.ref === paymentRef);
    if (!o || !p) throw new Error("That payment doesn't exist.");
    const now = vatOf(p);
    const country = p.place?.country ?? now?.country ?? "";
    const own = s.countries.find((c) => c.country === country);
    if (to === "country" && !own) throw new Error("Add this country's VAT rate in Settings first.");
    if (to !== "not_registered" && !s.number) throw new Error("Add your VAT number in Settings first.");
    const rate = to === "portugal" ? s.rate : to === "country" ? own!.rate : 0;
    const next: VatDecision = { treatment: to, rate, country, reason: note, review: false, decidedAt: new Date().toISOString(), by };
    o.payments = paymentsOf(o);
    const saved = o.payments.find((x) => x.ref === paymentRef)!;
    if (saleDay(p) >= invoicingToday()) {
      saved.vat = next;
      return { late: false };
    }
    saved.vatFix = next;
    return { late: now?.treatment !== to || now.rate !== rate };
  });
}

// ---- Access for machines ----

const key = () => process.env.INVOICING_API_KEY ?? "";
export const apiKeyReady = () => key().length >= 32;

/** Authorization: Bearer <INVOICING_API_KEY> */
export function apiAllowed(req: Request): boolean {
  const given = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return apiKeyReady() && timingSafeEqual(digest(given), digest(key()));
}
