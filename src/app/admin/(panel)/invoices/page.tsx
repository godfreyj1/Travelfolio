import Link from "next/link";
import { declineInvoiceRequest, saveInvoiceNumber } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { ModeBadge } from "@/components/admin/Badges";
import Tabs from "@/components/admin/Tabs";
import { requirePage } from "@/lib/admin";
import { bookingRefOf } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import { invoiceRows, isRequested, type InvoiceView } from "@/lib/invoicing";
import { listOrders } from "@/lib/store";

const VIEWS: Array<[InvoiceView, string]> = [["requests", "Customer requests"], ["sales", "All sales without an invoice"], ["issued", "Issued"]];
const MAX = 200;

export default async function Invoices(props: PageProps<"/admin/invoices">) {
  await requirePage("billing");
  const sp = await props.searchParams;
  const view = VIEWS.find(([v]) => v === sp.view)?.[0] ?? "requests";
  const live = sp.money !== "test";
  const orders = await listOrders();
  const rows = invoiceRows(orders, view, live);
  if (view === "issued") rows.reverse();
  const fresh = rows.filter((r) => !r.order.invoice?.exportedAt).length;
  const href = (v: InvoiceView, l: boolean) => `/admin/invoices?view=${v}${l ? "" : "&money=test"}`;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Invoices</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Travelfolio only gives proof of payment. Download the sales here, create the invoices in your invoicing system, then save each invoice number below.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Tabs label="Show" items={VIEWS.map(([v, name]) => ({ href: href(v, live), name: `${name} (${invoiceRows(orders, v, live).length})`, on: v === view }))} />
        <Tabs label="Payments shown" items={[{ href: href(view, true), name: "Real payments", on: live }, { href: href(view, false), name: "Test and demo payments", on: !live }]} />
      </div>
      {view !== "issued" && rows.length > 0 && (
        <form method="post" action="/api/admin/invoices/export" className="card flex flex-wrap items-center gap-4 text-sm">
          <input type="hidden" name="view" value={view} />
          {!live && <input type="hidden" name="money" value="test" />}
          <button className="btn">Download for the invoicing system (CSV)</button>
          <label className="flex items-center gap-2"><input type="checkbox" name="again" /> Include ones already downloaded</label>
          <span className="text-slate-600">{fresh} not downloaded yet. Refresh this page after downloading.</span>
        </form>
      )}
      {view === "sales" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Portuguese VAT law asks for an invoice for every sale, even when the customer doesn&apos;t request one. Ask your accountant which of these sales need one.</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Booking</th><th>Invoice to</th><th>Paid</th><th className="num">Amount</th><th>Downloaded</th><th>{view === "issued" ? "Invoice" : "Invoice number"}</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="text-center text-slate-500">{view === "requests" ? "No open requests." : view === "sales" ? "Every sale has an invoice, or there are no sales yet." : "No invoice numbers saved yet."}</td></tr>}
            {rows.slice(0, MAX).map(({ order: o, payment: p }) => {
              const r = o.invoiceRequest?.status === "open" ? o.invoiceRequest : undefined;
              return (
                <tr key={`${o.id}-${p.ref}`}>
                  <td className="whitespace-nowrap"><Link className="font-mono text-brand underline" href={`/admin/orders/${o.id}`}>{bookingRefOf(o)}</Link> <ModeBadge mode={p.mode} />{view === "sales" && isRequested(o) && <p className="text-xs font-semibold text-brand">Requested</p>}</td>
                  <td className="min-w-52">{r?.name ?? (p.customerName || "-")}{r?.taxNumber && <p className="text-slate-600">Tax no. {r.taxNumber}</p>}{r && <p className="whitespace-pre-line text-slate-600">{r.address}, {r.country}</p>}{r?.note && <p className="text-slate-600">Note: {r.note}</p>}<p className="text-slate-600">{p.email}</p></td>
                  <td className="whitespace-nowrap">{dateTime(p.paidAt)}</td>
                  <td className="num">{fmtExact(p.amount, p.currency)}{p.refunded > 0 && <p className="text-rose-700">refunded {fmtExact(p.refunded, p.currency)}{view === "issued" ? <><br />credit note may be needed</> : ""}</p>}</td>
                  <td className="whitespace-nowrap">{o.invoice?.exportedAt ? dateTime(o.invoice.exportedAt) : "No"}</td>
                  <td>
                    <ActionForm action={saveInvoiceNumber} hidden={{ orderId: o.id }} submit={o.invoice?.number ? "Change" : "Save"} variant="link" className="flex flex-wrap items-center gap-2">
                      <input aria-label={`Invoice number for ${bookingRefOf(o)}`} name="number" defaultValue={o.invoice?.number} className="input !w-36" maxLength={60} required />
                    </ActionForm>
                    {view === "requests" && <ActionForm action={declineInvoiceRequest} hidden={{ orderId: o.id }} submit="Decline request" variant="link" className="mt-2" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > MAX && <p className="text-sm text-slate-600">Showing {MAX} of {rows.length}. The download includes all of them.</p>}
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
