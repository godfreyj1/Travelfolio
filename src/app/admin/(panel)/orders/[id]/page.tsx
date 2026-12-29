import { notFound } from "next/navigation";
import { assignOrder, buildDraft, markConfirmationSent, markEmailSent } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { StatusBadge } from "@/components/admin/Badges";
import OrderBilling from "@/components/admin/OrderBilling";
import CancelNotice from "@/components/admin/CancelNotice";
import CheckList from "@/components/CheckList";
import ReviewPanel from "@/components/ReviewPanel";
import { requirePage } from "@/lib/admin";
import { readAudit } from "@/lib/audit";
import { fmt } from "@/lib/currency";
import { dateTime, dayMonthYear } from "@/lib/dates";
import { asLang, href } from "@/lib/i18n";
import { can, listStaff, OWNER } from "@/lib/staff";
import { estimateCar } from "@/lib/providers/cars";
import { isHeld } from "@/lib/order-mail";
import { getOrder } from "@/lib/store";
import { homeLevel, wantsHome } from "@/lib/stay";
import { tripTitle } from "@/lib/trip";

export default async function AdminOrder(props: PageProps<"/admin/orders/[id]">) {
  const who = await requirePage("orders");
  const { id } = await props.params;
  const o = await getOrder(id);
  if (!o) notFound();
  const d = o.details;
  const car = o.check.carHire;
  const review = can(who, "review");
  const unpaid = o.status === "preview" || o.status === "awaiting_payment";
  const reviewers = [OWNER, ...(await listStaff()).filter((s) => s.active && can(s, "review"))];
  const history = await readAudit(30, id);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Order <span className="font-mono">{o.id}</span></h1>
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600"><StatusBadge status={o.status} />{o.bookingRef ? ` Booking reference ${o.bookingRef} ·` : ""} Created {dateTime(o.createdAt)}{o.publishedAt ? ` · published ${dateTime(o.publishedAt)}` : ""}{o.attribution ? ` · came from ${o.attribution.source}${o.attribution.campaign ? `, ${o.attribution.campaign}` : ""}` : ""}</p>
      <div className="card grid gap-2 text-sm md:grid-cols-3">
        <p><b>Trip:</b> {tripTitle(o.check)}, {dayMonthYear(o.check.departDate)}, {o.check.days} days, ±{o.check.flexDays}d</p>
        <p><b>Cabin:</b> {o.check.ownFlights ? "customer has own flights (dates are landing to flight home)" : o.check.cabin}{o.check.returnCabin ? ` / ${o.check.returnCabin}` : ""}</p>
        <p><b>Party:</b> {o.check.adults} adults, children {o.check.childAges.join(", ") || "none"}, {o.check.rooms} {wantsHome(o.check) ? "bedroom(s)" : "room(s)"}</p>
        <p><b>Language:</b> {o.lang === "br" ? "Portuguese (Brazil)" : o.lang === "pt" ? "Portuguese (Portugal)" : "English"}</p>
        <p><b>Cap:</b> {fmt(o.check.budget, o.check.currency)}</p>
        <p><b>Stay:</b> {wantsHome(o.check) ? `apartment or house, ${homeLevel(o.check.hotelStars)}` : `${o.check.hotelStars}★ hotel`} · <b>Routing:</b> {o.check.routing}</p>
        <p><b>Holiday:</b> {(o.check.holidayTypes ?? []).join(", ") || "not given"} · <b>Reason:</b> {o.check.reason}</p>
        {car && <p className="md:col-span-3"><b>Car hire:</b> {estimateCar(car, o.check.currency).label}. Driver aged {car.driverAge}. Extras: {[
          car.extras.childSeats && `${car.extras.childSeats} child seat(s)`, car.extras.gps && "GPS", car.extras.additionalDriver && "additional driver", car.extras.fullCover && "zero-excess cover",
        ].filter(Boolean).join(", ") || "none"}</p>}
        {o.demoPayment && <p className="font-semibold text-amber-700">Demo payment (no money received)</p>}
        {o.emailRequestedAt && <p className="font-semibold text-brand md:col-span-3">Customer asked for an email copy on {dateTime(o.emailRequestedAt)}. {o.emailSentAt ? `Sent ${dateTime(o.emailSentAt)}.` : `Send them this address: ${href(asLang(o.lang), `/order/${o.id}`)}`}</p>}
        {d && <>
          <p><b>Traveller:</b> {d.name} ({d.email})</p>
          <p><b>Passport:</b> {d.nationality}{d.secondNationality ? ` + ${d.secondNationality}` : ""}</p>
          <p><b>Bags/fare:</b> {d.bags} bag(s), {d.fareFlex}</p>
          <p><b>Stops:</b> max {d.maxStops}, min layover {d.minLayoverHours}h</p>
          <p><b>Stay:</b> {d.neighbourhood}</p>
          <p><b>Ground:</b> {d.ground.join(", ")}</p>
          <p><b>Protect:</b> {d.priority}</p>
          {d.notes && <p className="md:col-span-3"><b>Notes:</b> {d.notes}</p>}
        </>}
      </div>
      {review && !unpaid && (
        <div className="card flex flex-wrap items-end gap-6">
          <ActionForm action={assignOrder} hidden={{ orderId: o.id }} submit="Assign" variant="btn-ghost" className="flex flex-wrap items-end gap-3">
            <div><label className="label" htmlFor="staffId">Handled by</label>
              <select id="staffId" name="staffId" defaultValue={o.assignedTo ?? ""} className="input"><option value="">Nobody</option>{reviewers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          </ActionForm>
          {o.emailRequestedAt && !o.emailSentAt && <ActionForm action={markEmailSent} hidden={{ orderId: o.id }} submit="I've sent the email copy" variant="btn-ghost" />}
          {o.status === "paid" && <ActionForm action={buildDraft} hidden={{ orderId: o.id }} submit="Build the draft now" />}
        </div>
      )}
      {o.agreement && !unpaid && (
        <div className="card space-y-2 text-sm">
          <p><b>Agreed at checkout</b> on {dateTime(o.agreement.at)}, terms of {o.agreement.termsVersion}{o.agreement.words ? <>: &ldquo;{o.agreement.words}&rdquo;</> : "."}</p>
          <p><b>Confirmation email:</b> {o.confirmationSentAt ? `sent ${dateTime(o.confirmationSentAt)}` : "not sent, so the customer keeps the 14 days to cancel"}. <b>Blueprint delivered:</b> {o.publishedAt ? dateTime(o.publishedAt) : "not yet"}.</p>
          {o.tradeoff && <p><b>Trade-off:</b> {o.tradeoff.answer ? `${o.tradeoff.answer} ${dateTime(o.tradeoff.answeredAt!)}` : `offered ${dateTime(o.tradeoff.offeredAt)}, no answer yet`}.</p>}
          {o.change && <p><b>Free change:</b> {o.change.departDate ? `new start date ${dayMonthYear(o.change.departDate)}` : `new stay level ${o.change.hotelStars}`}, {dateTime(o.change.at)}{o.change.revertedAt ? `. Went back to the first plan ${dateTime(o.change.revertedAt)}` : ""}. The trip above is the current one.</p>}
          {o.recheck && <p><b>Price recheck:</b> used {dateTime(o.recheck.at)}.</p>}
          {review && isHeld(o) && <ActionForm action={markConfirmationSent} hidden={{ orderId: o.id }} submit="Open the Blueprint" variant="btn-ghost" className="space-y-2">
            <label className="flex items-start gap-2"><input type="checkbox" name="sure" className="mt-0.5" /> I&apos;ve emailed the customer their confirmation myself: what they bought, the price, the sentence above and the full terms.</label>
          </ActionForm>}
        </div>
      )}
      <CancelNotice order={o} />
      {o.checks && <CheckList checks={o.checks} staff />}
      {o.tier === "assisted" && !unpaid && <p className="card text-sm"><b>Assisted booking:</b> {o.call?.doneAt ? `finished by ${o.call.log.at(-1)?.by ?? "the call centre"}, ${dateTime(o.call.doneAt)}` : o.call?.agentName ? `with ${o.call.agentName}, ${o.call.log.length} call${o.call.log.length === 1 ? "" : "s"} so far` : o.status === "published" ? "waiting for the call centre" : "goes to the call centre once the Blueprint is published"}. {d?.phone ?? "No phone number."}</p>}
      {can(who, "billing") && <OrderBilling order={o} />}
      {review && !unpaid && o.status !== "refunded" && o.status !== "paid" && (o.options ? <ReviewPanel order={o} /> : <p className="text-sm">Draft not ready yet. Refresh in a minute.</p>)}
      <section>
        <h2 className="mb-2 text-lg font-bold">History</h2>
        <ul className="space-y-1 text-sm text-slate-700">
          {history.length === 0 && <li>Nothing yet.</li>}
          {history.map((h, i) => <li key={i}><span className="text-slate-500">{dateTime(h.at)}</span> · {h.by}: {h.action}</li>)}
        </ul>
      </section>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
