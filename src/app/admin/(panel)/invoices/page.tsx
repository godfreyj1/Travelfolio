import Link from "next/link";
import { saveInvoiceNumber, sendAgain, sendToPrimavera, settleInvoiceRequest } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { ModeBadge } from "@/components/admin/Badges";
import Tabs from "@/components/admin/Tabs";
import { requirePage } from "@/lib/admin";
import { bookingRefOf, paymentsOf } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime, invoicingDay } from "@/lib/dates";
import { apiKeyReady, invoicingToday, readExports, saleDay, salesDays, type DailySales } from "@/lib/invoicing";
import { readSent, waitingNow } from "@/lib/primavera";
import { listOrders } from "@/lib/store";
import type { BillingDetails, Order, PaymentMode } from "@/lib/types";

type View = "days" | "requests" | "numbers" | "primavera";
const MAX = 200;

const sums = (lines: Array<DailySales["sales"][number] | DailySales["refunds"][number]>) =>
  (["EUR", "ZAR"] as const).map((c) => [c, lines.filter((l) => l.currency === c).reduce((s, l) => s + l.total, 0)] as const).filter(([, n]) => n > 0).map(([c, n]) => fmtExact(Math.round(n * 100) / 100, c)).join(" + ") || "-";

const NumberForm = ({ id, value }: { id: string; value?: string }) => (
  <ActionForm action={saveInvoiceNumber} hidden={{ id }} submit={value ? "Change" : "Save"} variant="link" className="flex flex-wrap items-center gap-2">
    <input aria-label={`Number for ${id}`} name="number" defaultValue={value} className="input !w-36" maxLength={60} required />
  </ActionForm>
);

const Billing = ({ b }: { b?: BillingDetails }) => <>{[b?.name, b?.taxNumber && `Tax no. ${b.taxNumber}`, b?.address, b?.country].filter(Boolean).map((l) => <p key={l} className="whitespace-pre-line">{l}</p>)}</>;

export default async function Invoices(props: PageProps<"/admin/invoices">) {
  await requirePage("billing");
  const sp = await props.searchParams;
  const view: View = sp.view === "requests" || sp.view === "numbers" || sp.view === "primavera" ? sp.view : "days";
  const live = sp.money !== "test";
  const [orders, done, sent, queue] = await Promise.all([listOrders(), readExports(), readSent(), waitingNow(live)]);
  const mine = (mode: PaymentMode) => (mode === "live") === live;
  const requests = orders.filter((o) => o.invoiceRequest?.status === "open" && paymentsOf(o).some((p) => mine(p.mode)));
  const days = salesDays(orders, live);
  const lines = numberLines(orders, mine);
  const href = (v: View, l: boolean) => `/admin/invoices?view=${v}${l ? "" : "&money=test"}`;
  const today = invoicingToday();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Invoices</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Every sale is invoiced by your invoicing system. Travelfolio hands over each day&apos;s sales and refunds, and keeps the numbers that come back. Customers only get proof of payment from this site.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Tabs label="Show" items={[
          { href: href("days", live), name: "Daily sales", on: view === "days" },
          { href: href("requests", live), name: `Customer requests (${requests.length})`, on: view === "requests" },
          { href: href("numbers", live), name: `No number yet (${lines.length})`, on: view === "numbers" },
          { href: href("primavera", live), name: `Primavera (${queue.length})`, on: view === "primavera" },
        ]} />
        <Tabs label="Payments shown" items={[{ href: href(view, true), name: "Real payments", on: live }, { href: href(view, false), name: "Test and demo payments", on: !live }]} />
      </div>

      {view === "days" && <>
        <p className="text-sm text-slate-600">{apiKeyReady() ? "The automatic connection is on." : "The automatic connection is off, so download each day by hand. Setup is in docs/INVOICING-API.md."} Days follow Portuguese time and can be handed over once they end.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Day</th><th className="num">Sales</th><th className="num">Total</th><th className="num">Refunds</th><th className="num">Refunded</th><th>Handed over</th><th>Excel file</th></tr></thead>
            <tbody>
              {days.length === 0 && <tr><td colSpan={7} className="text-center text-slate-500">No sales yet.</td></tr>}
              {days.slice(0, MAX).map((d) => (
                <tr key={d.date}>
                  <td className="whitespace-nowrap">{d.date}</td><td className="num">{d.sales.length}</td><td className="num">{sums(d.sales)}</td><td className="num">{d.refunds.length}</td><td className="num">{sums(d.refunds)}</td>
                  <td>{!live ? "Test only" : done[d.date] ? `${dateTime(done[d.date].at)}, ${done[d.date].by}` : d.date >= today ? "Day not finished" : <b className="text-rose-700">Not yet</b>}</td>
                  <td>{live && d.date >= today ? "-" : (
                    <form method="post" action="/api/admin/daily-sales"><input type="hidden" name="date" value={d.date} />{!live && <input type="hidden" name="money" value="test" />}<button className="font-semibold text-brand underline">Download</button></form>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}

      {view === "primavera" && <>
        <p className="max-w-3xl text-sm text-slate-600">{live ? "Finished days waiting for an invoice or credit note in Primavera, from the first day chosen in Settings. Don't also import their Excel files, or they are invoiced twice." : "Test and demo payments from finished days. They only go to the test company in Primavera, one at a time."}</p>
        <ActionForm action={sendToPrimavera} hidden={{ live: live ? "1" : "0" }} submit={live ? "Send now" : "Send one test payment"} variant="btn-ghost" />
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kind</th><th>ID</th><th>Day</th><th className="num">Amount</th><th>State</th></tr></thead>
            <tbody>
              {queue.length === 0 && <tr><td colSpan={5} className="text-center text-slate-500">Nothing is waiting.</td></tr>}
              {queue.slice(0, MAX).map(({ kind, day, line }) => {
                const s = sent[line.id];
                const unclear = s?.state === "check" || s?.state === "sending";
                return (
                  <tr key={line.id}><td>{kind === "sale" ? "Sale" : "Refund"}</td><td className="font-mono text-xs">{line.id}</td><td className="whitespace-nowrap">{day}</td><td className="num">{fmtExact(line.total, line.currency)}</td>
                    <td className="min-w-64 space-y-2">{!s ? "Waiting" : unclear ? <>
                      <p className="font-semibold text-rose-700">Look for {line.id} in Primavera. {s.note}</p>
                      <div>It&apos;s there: <NumberForm id={line.id} /></div>
                      <ActionForm action={sendAgain} hidden={{ id: line.id }} submit="It isn't there, send it again" variant="link" className="" />
                    </> : <p>Not sent. {s.note}</p>}</td></tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {Object.entries(sent).some(([, s]) => s.state === "sent" && s.note) && <ul className="space-y-1 text-sm text-rose-700">{Object.entries(sent).filter(([, s]) => s.state === "sent" && s.note).map(([id, s]) => <li key={id}>{id}: {s.note}</li>)}</ul>}
      </>}

      {view === "requests" && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Booking</th><th>Customer</th><th>Asked</th><th>Wants on the invoice</th><th>Invoice number</th><th>Done?</th></tr></thead>
            <tbody>
              {requests.length === 0 && <tr><td colSpan={6} className="text-center text-slate-500">No open requests.</td></tr>}
              {requests.map((o) => (
                <tr key={o.id}>
                  <td className="whitespace-nowrap"><Link className="font-mono text-brand underline" href={`/admin/orders/${o.id}`}>{bookingRefOf(o)}</Link></td>
                  <td>{o.details?.name}<p className="text-slate-600">{o.details?.email}</p></td>
                  <td className="whitespace-nowrap">{dateTime(o.invoiceRequest!.requestedAt)}</td>
                  <td className="min-w-52"><Billing b={o.details?.billing} />{o.invoiceRequest!.changes && <div className="mt-1 rounded bg-amber-50 p-2 text-amber-900"><b>Asked too late for the first invoice, so it may need correcting:</b><Billing b={o.invoiceRequest!.changes} /></div>}{o.invoiceRequest!.note && <p className="text-slate-600">Note: {o.invoiceRequest!.note}</p>}</td>
                  <td>{paymentsOf(o).map((p) => <NumberForm key={p.ref} id={p.receiptNo} value={p.invoiceNo} />)}</td>
                  <td className="space-y-1">
                    <ActionForm action={settleInvoiceRequest} hidden={{ orderId: o.id, to: "sent" }} submit="I've sent it" variant="link" className="" />
                    <ActionForm action={settleInvoiceRequest} hidden={{ orderId: o.id, to: "declined" }} submit="Decline" variant="link" className="" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === "numbers" && <>
        <p className="text-sm text-slate-600">Sales without an invoice number and refunds without a credit note number. A connected invoicing system fills these in; otherwise type them here.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kind</th><th>ID</th><th>Booking</th><th>Day</th><th className="num">Amount</th><th>Number</th></tr></thead>
            <tbody>
              {lines.length === 0 && <tr><td colSpan={6} className="text-center text-slate-500">Nothing is missing a number.</td></tr>}
              {lines.slice(0, MAX).map((l) => (
                <tr key={l.id}><td className="whitespace-nowrap">{l.kind} <ModeBadge mode={l.mode} /></td><td className="font-mono text-xs">{l.id}</td><td><Link className="font-mono text-brand underline" href={`/admin/orders/${l.order.id}`}>{bookingRefOf(l.order)}</Link></td><td className="whitespace-nowrap">{l.day}</td><td className="num">{l.amount}</td><td><NumberForm id={l.id} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
        {lines.length > MAX && <p className="text-sm text-slate-600">Showing the oldest {MAX} of {lines.length}.</p>}
      </>}
    </div>
  );
}

/** Sales and finished refunds that have no invoice or credit note number, oldest first. */
function numberLines(orders: Order[], mine: (m: PaymentMode) => boolean) {
  return orders.flatMap((order) => paymentsOf(order).filter((p) => mine(p.mode)).flatMap((p) => [
    ...(p.invoiceNo ? [] : [{ kind: "Sale", id: p.receiptNo, day: saleDay(p), amount: fmtExact(p.amount, p.currency), mode: p.mode, order }]),
    ...(order.refunds ?? []).filter((r) => r.paymentRef === p.ref && r.status === "processed" && !r.creditNoteNo).map((r) => ({ kind: "Refund", id: r.id, day: invoicingDay(r.settledAt ?? r.at), amount: fmtExact(r.amount, r.currency), mode: p.mode, order })),
  ])).sort((a, b) => a.day.localeCompare(b.day));
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
