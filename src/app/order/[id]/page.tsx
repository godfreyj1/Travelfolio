import Link from "next/link";
import { notFound } from "next/navigation";
import DetailsForm from "@/components/DetailsForm";
import { fmt, planningFee } from "@/lib/currency";
import { findPlace } from "@/lib/places";
import { CABIN_LABEL } from "@/lib/solver";
import { getOrder } from "@/lib/store";

export default async function OrderPage(props: PageProps<"/order/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const order = await getOrder(id);
  if (!order) notFound();
  const c = order.check;
  const city = (x: string) => findPlace(x)?.city ?? x;

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-sea">Trip Blueprint</p>
      <h1 className="text-3xl font-bold">{city(c.origin)} → {city(c.destination)}</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">
        {c.days} days from {c.departDate} · {CABIN_LABEL[c.cabin]} · {c.adults} adult{c.adults > 1 ? "s" : ""} · cap {fmt(c.budget, c.currency)}
      </p>

      {order.status === "awaiting_payment" && (
        <>
          {sp.payment === "failed" && <p className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">We couldn&apos;t confirm your payment. You have not been charged twice; please try again.</p>}
          <h2 className="mb-3 text-lg font-semibold">A few more details so we price it accurately</h2>
          <DetailsForm orderId={order.id} currency={c.currency} blueprintFee={planningFee("blueprint", c.days, c.currency)} assistedFee={planningFee("assisted", c.days, c.currency)} />
        </>
      )}

      {(order.status === "paid" || order.status === "drafted" || order.status === "in_review") && (
        <div className="card">
          <h2 className="text-lg font-semibold">Payment received. Your Blueprint is being built.</h2>
          <p className="mt-2 text-sm text-slate-700">
            Our engine has started assembling your options. A travel researcher will now check live fares, baggage rules, transfer times and entry requirements. Your verified Blueprint will be emailed to {order.details?.email} within 24 hours.
          </p>
          <p className="mt-3 text-xs text-slate-500">Reference: {order.id}</p>
        </div>
      )}

      {order.status === "published" && (
        <div className="card">
          <h2 className="text-lg font-semibold">Your Blueprint is ready.</h2>
          <Link href={`/blueprint/${order.id}`} className="btn mt-4">Open my Blueprint</Link>
        </div>
      )}

      {order.status === "refunded" && <div className="card text-sm">This order was refunded.</div>}
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
