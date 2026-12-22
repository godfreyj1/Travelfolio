import Link from "next/link";
import { notFound } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import BlueprintView from "@/components/BlueprintView";
import DetailsForm from "@/components/DetailsForm";
import EmailCopyButton from "@/components/EmailCopyButton";
import MaskedPreview from "@/components/MaskedPreview";
import { bookingRefOf } from "@/lib/billing";
import { fmt, planningFee } from "@/lib/currency";
import { CALL_TIMES } from "@/lib/calls";
import { COUNTRIES } from "@/lib/countries";
import { HOLIDAY_TYPES, REASONS, label } from "@/lib/labels";
import { CABIN_LABEL } from "@/lib/solver";
import { getSettings } from "@/lib/settings";
import { getOrder } from "@/lib/store";
import { patternLabel, routeLine, tripTitle } from "@/lib/trip";

export default async function OrderPage(props: PageProps<"/[lang]/order/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const order = await getOrder(id);
  if (!order) notFound();
  const c = order.check;
  const route = routeLine(c);
  const { fees } = await getSettings();
  const blueprintFee = planningFee("blueprint", c.days, c.currency, fees);
  const types = (c.holidayTypes ?? []).map((t) => label(HOLIDAY_TYPES, t)).join(", ");

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">Trip Blueprint</p>
      <h1 className="text-3xl font-bold">{tripTitle(c)}</h1>
      {route && <p className="mt-1 text-sm font-semibold text-slate-700">{route}</p>}
      <p className="mt-1 mb-6 text-sm text-slate-600">
        {c.days} days from {c.departDate} · {CABIN_LABEL[c.cabin]} · {patternLabel(c)} · {c.routing === "direct" ? "direct flights only" : "flexible routing"} · {c.hotelStars}-star stay ·{" "}
        {c.adults} adult{c.adults > 1 ? "s" : ""} · {label(REASONS, c.reason ?? "holiday")}{types ? ` · ${types}` : ""} · cap {fmt(c.budget, c.currency)}
      </p>

      {(order.status === "preview" || order.status === "awaiting_payment") && (
        <div className="space-y-10">
          {sp.payment === "failed" && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">We couldn&apos;t confirm your payment, and you have not been charged. Please try again.</p>}
          {sp.payment === "checking" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">We couldn&apos;t reach the payment company to confirm your payment. If you paid, please don&apos;t pay again: refresh this page in a few minutes. Reference: {order.id}</p>}
          <section>
            <h2 className="mb-1 text-xl font-bold">Your Blueprint preview</h2>
            <p className="mb-4 text-sm text-slate-600">Here&apos;s how your budget splits across three options. Buy the Blueprint to unlock the exact flights, hotels, day-by-day plan and booking links.</p>
            <MaskedPreview check={c} options={order.options ?? []} insights={order.insights ?? []} />
          </section>
          <section className="mx-auto max-w-3xl">
            <h2 className="mb-1 text-xl font-bold">Unlock the full Blueprint · {fmt(blueprintFee, c.currency)}</h2>
            <p className="mb-4 text-sm text-slate-600">A few more details so we can price it exactly. Full refund if we can&apos;t make your numbers work.</p>
            <DetailsForm countries={COUNTRIES} callTimes={CALL_TIMES} orderId={order.id} currency={c.currency} blueprintFee={blueprintFee} assistedFee={planningFee("assisted", c.days, c.currency, fees)} direct={c.routing === "direct"} />
          </section>
        </div>
      )}

      {order.status === "paid" && (
        <div className="card mx-auto max-w-3xl">
          <AutoRefresh />
          <h2 className="text-lg font-semibold">Payment received. Building your Blueprint…</h2>
          <p className="mt-2 text-sm text-slate-700">This usually takes under a minute. This page updates by itself.</p>
          <p className="mt-3 text-xs text-slate-500">Booking reference: {bookingRefOf(order)}</p>
        </div>
      )}

      {(order.status === "in_review" || order.status === "published") && (
        <div className="space-y-6">
          <div className={`card ${order.status === "published" ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"}`}>
            {order.status === "published" ? (
              <p className="text-sm font-semibold text-emerald-900">Your Blueprint is ready. We checked it automatically: see &quot;How we checked this Blueprint&quot; for which prices are live. Book each part below, under your own name.</p>
            ) : (
              <p className="text-sm text-amber-900">
                <b>We couldn&apos;t complete your Blueprint automatically.</b> Our team has been alerted and will contact you. If your trip can&apos;t be made to work, you&apos;ll get a full refund of the planning fee.
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <EmailCopyButton orderId={order.id} email={order.details?.email} already={Boolean(order.emailRequestedAt)} />
              <Link className="text-sm font-semibold text-brand underline" href={`/order/${order.id}/receipt`}>Proof of payment</Link>
              <span className="text-xs text-slate-600">Bookmark this page to come back any time. Booking reference: <b>{bookingRefOf(order)}</b></span>
            </div>
          </div>
          {order.tier === "assisted" && !order.call?.doneAt && (
            <p className="card text-sm"><b>Your guided booking call:</b> we&apos;ll call {order.details?.phone ? `you on the number ending ${order.details.phone.replace(/\D/g, "").slice(-3)}` : "you"} once your Blueprint is ready ({CALL_TIMES[order.details?.callTime ?? "any"].toLowerCase()}). Have this page open. You book and pay on each supplier&apos;s own site: we&apos;ll never ask for card details, passwords or PINs.</p>
          )}
          {order.options && order.options.length > 0 ? (
            <BlueprintView check={c} options={order.options} itinerary={order.itinerary} entry={order.entry} checks={order.checks} insights={order.insights} />
          ) : (
            <div className="card text-sm">No flights on this route met your routing and connection rules, so we couldn&apos;t build the plan. We&apos;ll contact you to change the trip or refund the planning fee in full.</div>
          )}
        </div>
      )}

      {order.status === "refunded" && <div className="card text-sm">This order was refunded. <Link className="font-semibold text-brand underline" href={`/order/${order.id}/receipt`}>View proof of payment</Link></div>}
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
