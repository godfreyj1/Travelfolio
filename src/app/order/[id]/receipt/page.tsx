import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { paymentsOf, vatInside } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import { tierName } from "@/lib/payments";
import { getSettings, sellerFor } from "@/lib/settings";
import { getOrder } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

export const metadata = { title: "Receipt · Travelfolio", robots: { index: false } };

/** Printable receipt for each payment on an order. For the customer and for staff. */
export default async function Receipt(props: PageProps<"/order/[id]/receipt">) {
  const { id } = await props.params;
  const order = await getOrder(id);
  const payments = order ? paymentsOf(order) : [];
  if (!order || !payments.length) notFound();
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <div className="no-print flex items-center justify-between"><Link href={`/order/${id}`} className="text-sm text-brand underline">Back to your trip</Link><PrintButton /></div>
      {payments.map((p) => {
        const seller = p.seller ?? sellerFor(settings, p.currency);
        // South African VAT vendors issue tax invoices. EUR documents stay plain receipts (see the settings page).
        const title = p.currency === "ZAR" && seller.vatNumber ? "Tax invoice" : "Payment receipt";
        const refunds = (order.refunds ?? []).filter((r) => r.paymentRef === p.ref && (r.status === "processed" || r.status === "pending"));
        const vat = seller.vatRate ? vatInside(p.amount, seller.vatRate) : 0;
        return (
          <article key={p.ref} className="card text-sm">
            {p.mode !== "live" && <p className="mb-4 rounded-lg bg-violet-100 px-4 py-2 text-center font-semibold text-violet-900">{p.mode === "test" ? "TEST" : "DEMO"}: no money was charged</p>}
            <div className="flex flex-wrap justify-between gap-4">
              <div><h1 className="text-2xl font-bold">{title}</h1><p className="text-slate-600">{p.receiptNo}<br />{dateTime(p.paidAt)}</p></div>
              <div className="text-right"><p className="font-semibold">{seller.legalName || "Travelfolio"}</p>{[seller.address, seller.regNo && `Reg. no. ${seller.regNo}`, seller.vatNumber && `VAT no. ${seller.vatNumber}`, seller.email].filter(Boolean).map((l) => <p key={l} className="text-slate-600">{l}</p>)}</div>
            </div>
            {p.customerName && <p className="mt-5"><span className="text-slate-600">Paid by</span> {p.customerName}</p>}
            <table className="mt-5 w-full">
              <tbody>
                <tr className="border-y border-slate-200"><td className="py-3">1 × {tierName(p.tier)}<br /><span className="text-slate-600">{tripTitle(order.check)}, {order.check.days} days from {order.check.departDate}</span></td><td className="py-3 text-right align-top tabular-nums">{fmtExact(p.amount, p.currency)}</td></tr>
                {vat > 0 && <><tr><td className="pt-3 text-slate-600">Price before VAT</td><td className="pt-3 text-right tabular-nums">{fmtExact(p.amount - vat, p.currency)}</td></tr><tr><td className="text-slate-600">VAT at {seller.vatRate}%</td><td className="text-right tabular-nums">{fmtExact(vat, p.currency)}</td></tr></>}
                <tr className="font-semibold"><td className="pt-3">Total paid</td><td className="pt-3 text-right tabular-nums">{fmtExact(p.amount, p.currency)}</td></tr>
                {refunds.map((r) => <tr key={r.id}><td className="pt-2">Refund, {dateTime(r.at)}{r.status === "pending" ? " (on its way)" : ""}</td><td className="pt-2 text-right tabular-nums">-{fmtExact(r.amount, r.currency)}</td></tr>)}
              </tbody>
            </table>
            <p className="mt-6 text-xs text-slate-500">This is our planning fee only. Flights, stays and activities are booked and paid for directly with each supplier. Order {order.id}, payment reference {p.ref}.</p>
          </article>
        );
      })}
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
