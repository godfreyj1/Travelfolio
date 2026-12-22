import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { bookingRefOf, paymentsOf } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import { tierName } from "@/lib/payments";
import { getSettings, sellerNow } from "@/lib/settings";
import { getOrder } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

export const metadata = { title: "Proof of payment · Travelfolio", robots: { index: false } };

/** Printable proof of payment for each payment on an order. For the customer and for staff. */
export default async function Receipt(props: PageProps<"/[lang]/order/[id]/receipt">) {
  const { id } = await props.params;
  const order = await getOrder(id);
  const payments = order ? paymentsOf(order) : [];
  if (!order || !payments.length) notFound();
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <div className="no-print flex items-center justify-between"><Link href={`/order/${id}`} className="text-sm text-brand underline">Back to your trip</Link><PrintButton /></div>
      <p className="no-print text-sm text-slate-600">Need your invoice? <Link className="font-semibold text-brand underline" href={`/invoice?ref=${encodeURIComponent(bookingRefOf(order))}`}>Ask us to send it</Link></p>
      {payments.map((p) => {
        const seller = p.seller ?? sellerNow(settings);
        const refunds = (order.refunds ?? []).filter((r) => r.paymentRef === p.ref && (r.status === "processed" || r.status === "pending"));
        return (
          <article key={p.ref} className="card text-sm">
            {p.mode !== "live" && <p className="mb-4 rounded-lg bg-violet-100 px-4 py-2 text-center font-semibold text-violet-900">{p.mode === "test" ? "TEST" : "DEMO"}: no money was charged</p>}
            <div className="flex flex-wrap justify-between gap-4">
              <div><h1 className="text-2xl font-bold">Proof of payment</h1><p className="text-slate-600">{p.receiptNo}<br />{dateTime(p.paidAt)}</p></div>
              <div className="text-right"><p className="font-semibold">{seller.legalName || "Travelfolio"}</p>{[seller.address, seller.regNo && `Reg. no. ${seller.regNo}`, seller.email].filter(Boolean).map((l) => <p key={l} className="text-slate-600">{l}</p>)}</div>
            </div>
            {p.customerName && <p className="mt-5"><span className="text-slate-600">Paid by</span> {p.customerName}</p>}
            <table className="mt-5 w-full">
              <tbody>
                <tr className="border-y border-slate-200"><td className="py-3">1 × {tierName(p.tier)}<br /><span className="text-slate-600">{tripTitle(order.check)}, {order.check.days} days from {order.check.departDate}</span></td><td className="py-3 text-right align-top tabular-nums">{fmtExact(p.amount, p.currency)}</td></tr>
                <tr className="font-semibold"><td className="pt-3">Total paid</td><td className="pt-3 text-right tabular-nums">{fmtExact(p.amount, p.currency)}</td></tr>
                {refunds.map((r) => <tr key={r.id}><td className="pt-2">Refund, {dateTime(r.at)}{r.status === "pending" ? " (on its way)" : ""}</td><td className="pt-2 text-right tabular-nums">-{fmtExact(r.amount, r.currency)}</td></tr>)}
              </tbody>
            </table>
            <p className="mt-6"><span className="text-slate-600">Booking reference</span> <b>{bookingRefOf(order)}</b></p>
            <p className="mt-3 text-xs text-slate-500">This is a proof of payment, not an invoice. It covers our planning fee only. Flights, stays and activities are booked and paid for directly with each supplier. Payment reference {p.ref}.</p>
            {order.agreement && <p className="mt-3 text-xs text-slate-500">When you ordered ({dateTime(order.agreement.at)}), you accepted our Terms of Use of {order.agreement.termsVersion} and asked us to start straight away. You accepted that you lose the 14-day right to cancel once {p.tier === "assisted" ? "your guided booking is finished" : "your Blueprint has been delivered"}.</p>}
          </article>
        );
      })}
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
