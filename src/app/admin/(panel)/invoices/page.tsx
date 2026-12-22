import Link from "next/link";
import { saveInvoiceNumber, settleInvoiceRequest } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { ModeBadge } from "@/components/admin/Badges";
import Tabs from "@/components/admin/Tabs";
import { requirePage } from "@/lib/admin";
import { bookingRefOf, paymentsOf } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime, invoicingDay } from "@/lib/dates";
import { apiKeyReady, invoicingToday, readExports, saleDay, salesDays, type DailySales } from "@/lib/invoicing";
import { listOrders } from "@/lib/store";
import type { BillingDetails, Order, PaymentMode } from "@/lib/types";

type View = "days" | "requests" | "numbers";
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
  const view: View = sp.view === "requests" || sp.view === "numbers" ? sp.view : "days";
  const live = sp.money !== "test";
  const [orders, done] = await Promise.all([listOrders(), readExports()]);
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
