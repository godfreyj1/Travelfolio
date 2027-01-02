import Link from "next/link";
import { notFound } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import BlueprintView from "@/components/BlueprintView";
import ChangePanel from "@/components/ChangePanel";
import { ConfirmEmailForm } from "@/components/DeliveryForms";
import DetailsForm from "@/components/DetailsForm";
import EmailCopyButton from "@/components/EmailCopyButton";
import MaskedPreview from "@/components/MaskedPreview";
import ShareButton from "@/components/ShareButton";
import RecheckPanel from "@/components/RecheckPanel";
import { ReminderForm } from "@/components/ReminderForms";
import TradeoffChoice from "@/components/TradeoffChoice";
import { translator } from "@/i18n";
import { bookingRefOf, isUnpaid } from "@/lib/billing";
import { rightToCancel } from "@/lib/cancel";
import { compromisesOf, compromiseText } from "@/lib/compromise";
import { fmt, planningFee } from "@/lib/currency";
import { dateTime, dayMonthYear, noticeTime } from "@/lib/dates";
import { CALL_TIMES } from "@/lib/calls";
import { COUNTRIES } from "@/lib/countries";
import { isDelivered } from "@/lib/deliver";
import { activeFlight } from "@/lib/flight-booking";
import { bookingOn } from "@/lib/flight-gate";
import { asLang, href } from "@/lib/i18n";
import { CABIN_LABEL, HOLIDAY_TYPES, REASONS, label } from "@/lib/labels";
import { getSettings } from "@/lib/settings";
import { getOrder } from "@/lib/store";
import { canAskReminder, isExpired, isReminderTime, keptUntil } from "@/lib/unpaid";
import { homeLevel, wantsHome } from "@/lib/stay";
import { patternLabel, routeLine, tripTitle } from "@/lib/trip";

export default async function OrderPage(props: PageProps<"/[lang]/order/[id]">) {
  const { id, lang: l } = await props.params;
  const lang = asLang(l);
  const t = translator(lang);
  const sp = await props.searchParams;
  const order = await getOrder(id);
  if (!order) notFound();
  const c = order.check;
  const route = routeLine(c, t);
  const { fees, sellAssisted } = await getSettings();
  const blueprintFee = planningFee("blueprint", c.days, c.currency, fees);
  const delivered = isDelivered(order);
  const flight = delivered ? await activeFlight(order.id) : null;
  const expired = isExpired(order);
  const askReminder = canAskReminder(order);
  const changes = compromisesOf(c, order.options?.[0]);
  const types = (c.holidayTypes ?? []).map((x) => label(HOLIDAY_TYPES, x, t)).join(", ");

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t("Trip Blueprint")}</p>
      <h1 className="text-3xl font-bold">{tripTitle(c, t)}</h1>
      {route && <p className="mt-1 text-sm font-semibold text-slate-700">{route}</p>}
      <p className="mt-1 mb-6 text-sm text-slate-600">
        {t("{n} days from {date}", { n: c.days, date: dayMonthYear(c.departDate) })} · {c.ownFlights ? patternLabel(c, t) : `${t(CABIN_LABEL[c.cabin])} · ${patternLabel(c, t)} · ${t(c.routing === "direct" ? "direct flights only" : "flexible routing")}`} · {wantsHome(c) ? `${t("apartment or house")}, ${t(homeLevel(c.hotelStars))}` : t("{n}-star stay", { n: c.hotelStars })} ·{" "}
        {t(c.adults > 1 ? "{n} adults" : "{n} adult", { n: c.adults })} · {label(REASONS, c.reason ?? "holiday", t)}{types ? ` · ${types}` : ""} · {t("cap {amount}", { amount: fmt(c.budget, c.currency, lang) })}
      </p>

      {(order.status === "preview" || order.status === "awaiting_payment") && (
        <div className="space-y-10">
          {sp.payment === "failed" && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{t("We couldn't confirm your payment, and you have not been charged. Please try again.")}</p>}
          {sp.payment === "checking" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("We couldn't reach the payment company to confirm your payment. If you paid, please don't pay again: refresh this page in a few minutes. Reference: {ref}", { ref: order.id })}</p>}
          {expired ? <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("The 72 hours we keep an unpaid trip are over, so it will be deleted soon. If you've just paid, wait a few minutes and refresh this page.")} <Link href={href(lang, "/#check")} className="font-semibold underline">{t("Check my budget again")}</Link></p>
            : isUnpaid(order) && <p className={`rounded-lg px-4 py-3 text-sm ${isReminderTime(order) ? "bg-amber-50 text-amber-900" : "bg-brand-soft text-slate-700"}`}>{isReminderTime(order) && <b>{t("Your trip is still waiting for you.")} </b>}{t("We keep this trip until {date}. If you haven't bought the Blueprint by then, we delete it with your details.", { date: noticeTime(keptUntil(order), lang) })}</p>}
          <section>
            <h2 className="mb-1 text-xl font-bold">{t("Your Blueprint preview")}</h2>
            {changes.length > 0 && <div className="my-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p>{t("We couldn't meet everything you asked for. This is what's different in the closest plan:")}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 font-semibold">{changes.map((x, i) => <li key={i}>{compromiseText(x, t, (n) => fmt(n, c.currency, lang))}</li>)}</ul>
            </div>}
            <p className="mb-4 text-sm text-slate-600">{c.ownFlights ? t("Buy the Blueprint to unlock the exact stays, day-by-day plan and booking links.") : changes.length ? t("Buy the Blueprint to unlock the exact flights, stays, day-by-day plan and booking links.") : t("Here's how your budget splits across three options. Buy the Blueprint to unlock the exact flights, stays, day-by-day plan and booking links.")}</p>
            <MaskedPreview lang={lang} check={c} options={order.options ?? []} insights={order.insights ?? []} />
            {Boolean(order.options?.length) && !expired && <div className="mt-4"><ShareButton orderId={order.id} /></div>}
          </section>
          {Boolean(order.options?.length) && !expired && <section className="mx-auto max-w-3xl">
            <h2 className="mb-1 text-xl font-bold">{t("Unlock the full Blueprint")} · {fmt(blueprintFee, c.currency, lang)}</h2>
            <p className="mb-4 text-sm text-slate-600">{t("A few more details so we can price it exactly. If the closest plan needs a trade-off, you choose first: accept it, or get a full refund.")}</p>
            <DetailsForm offerReminder={askReminder && !order.reminder} countries={COUNTRIES[lang]} callTimes={CALL_TIMES} orderId={order.id} currency={c.currency} blueprintFee={blueprintFee} assistedFee={sellAssisted ? planningFee("assisted", c.days, c.currency, fees) : null} direct={c.routing === "direct"} ownFlights={Boolean(c.ownFlights)} home={wantsHome(c)} />
            {order.reminder && !order.reminder.sentAt && !isReminderTime(order) && <p role="status" className="mt-4 text-sm text-emerald-700">{t("We'll email you one reminder if you haven't bought this trip 24 hours after you made it.")}</p>}
            {askReminder && !order.reminder && <ReminderForm orderId={order.id} />}
          </section>}
        </div>
      )}

      {order.status === "paid" && !order.cancellation && (
        <div className="card mx-auto max-w-3xl">
          <AutoRefresh />
          <h2 className="text-lg font-semibold">{t("Payment received. Building your Blueprint…")}</h2>
          <p className="mt-2 text-sm text-slate-700">{t("This usually takes under a minute. This page updates by itself.")}</p>
          <p className="mt-3 text-xs text-slate-500">{t("Booking reference")}: {bookingRefOf(order)}</p>
        </div>
      )}

      {order.status === "needs_choice" && !order.cancellation && <TradeoffChoice order={order} lang={lang} />}

      {order.status === "drafted" && !order.cancellation && (
        <div className="card mx-auto max-w-3xl border-amber-300 bg-amber-50">
          <AutoRefresh seconds={20} />
          <h2 className="text-lg font-semibold">{t("Your Blueprint is ready, but we couldn't email your confirmation")}</h2>
          <p className="mt-2 text-sm text-slate-700">{t("We have to confirm your purchase by email before we open the Blueprint. Please check your address and send it again. We also keep trying by ourselves, and our team has been told.")}</p>
          <ConfirmEmailForm orderId={order.id} email={order.details?.email ?? ""} />
          <p className="mt-3 text-xs text-slate-500">{t("Booking reference")}: {bookingRefOf(order)}</p>
        </div>
      )}

      {(order.status === "in_review" || order.status === "published") && (delivered || !order.cancellation) && (
        <div className="space-y-6">
          <div className={`card ${order.status === "published" ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"}`}>
            {order.status === "published" ? (
              <p className="text-sm font-semibold text-emerald-900">{t("Your Blueprint is ready. We checked it automatically: see \"How we checked this Blueprint\" for which prices are live. Book each part below, under your own name.")}</p>
            ) : (
              <p className="text-sm text-amber-900">
                <b>{t("We couldn't complete your Blueprint automatically.")}</b> {t("Our team has been alerted and will contact you. If your trip can't be made to work, you'll get a full refund of the planning fee.")}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {delivered && <ShareButton orderId={order.id} />}
              {delivered && <EmailCopyButton orderId={order.id} email={order.details?.email} already={Boolean(order.emailRequestedAt)} />}
              <Link className="text-sm font-semibold text-brand underline" href={href(lang, `/order/${order.id}/receipt`)}>{t("Proof of payment")}</Link>
              <span className="text-xs text-slate-600">{t("Bookmark this page to come back any time.")} {t("Booking reference")}: <b>{bookingRefOf(order)}</b></span>
            </div>
          </div>
          {order.tier === "assisted" && !order.call?.doneAt && (
            <p className="card text-sm"><b>{t("Your guided booking call:")}</b> {order.details?.phone ? t("we'll call you on the number ending {digits} once your Blueprint is ready", { digits: order.details.phone.replace(/\D/g, "").slice(-3) }) : t("we'll call you once your Blueprint is ready")} ({t(CALL_TIMES[order.details?.callTime ?? "any"]).toLowerCase()}). {t("Have this page open. You book and pay on each supplier's own site: we'll never ask for card details, passwords or PINs.")}</p>
          )}
          {flight && <p className="card text-sm"><b>{t(flight.status === "booked" ? "Your flights are booked." : flight.status === "booking" ? "We're booking your flights." : "We're still waiting for the airline's answer about your flights.")}</b> {t("The details are on the private page you opened when you booked, and in our email. Please don't book these flights again.")}</p>}
          {delivered && !flight && <ChangePanel order={order} lang={lang} />}
          {delivered && <RecheckPanel order={order} lang={lang} />}
          {!delivered ? null : order.options && order.options.length > 0 ? (
            <BlueprintView lang={lang} check={c} options={order.options} itinerary={order.itinerary} entry={order.entry} checks={order.checks} insights={order.insights}
              flightsHere={bookingOn() && order.status === "published" && !order.cancellation ? { orderId: order.id, open: !flight } : undefined} />
          ) : (
            <div className="card text-sm">{t("No flights on this route met your routing and connection rules, so we couldn't build the plan. We'll contact you to change the trip or refund the planning fee in full.")}</div>
          )}
        </div>
      )}

      {order.cancellation && order.status !== "refunded" && <p className="card mt-6 text-sm">{t(order.tradeoff?.answer === "declined" ? "You declined the closest plan on {date}. We'll refund you in full within 14 days of that date." : "You cancelled this purchase on {date}. We'll refund you within 14 days of that date.", { date: dateTime(order.cancellation.at, lang) })}</p>}
      {!order.cancellation && rightToCancel(order, fees).can && (
        <p className="mt-8 text-sm"><Link className="font-semibold text-brand underline" href={href(lang, `/cancel?ref=${encodeURIComponent(bookingRefOf(order))}`)}>{t("Cancel this purchase")}</Link></p>
      )}

      {order.status === "refunded" && <div className="card text-sm">{t("This order was refunded.")} <Link className="font-semibold text-brand underline" href={href(lang, `/order/${order.id}/receipt`)}>{t("View proof of payment")}</Link></div>}
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
