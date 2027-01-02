import Link from "next/link";
import { notFound } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import { BookFlightsButton, FlightForm } from "@/components/FlightBooking";
import { translator } from "@/i18n";
import { COUNTRIES } from "@/lib/countries";
import { fmt, fmtExact } from "@/lib/currency";
import { dateTime, dayMonthYear } from "@/lib/dates";
import { finishFlight, getFlight, isStale, type FareRule } from "@/lib/flight-booking";
import { bookingOn } from "@/lib/flight-gate";
import { asLang, href } from "@/lib/i18n";
import { CABIN_LABEL } from "@/lib/labels";
import { getOrder } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

const LINK = "font-semibold text-brand underline";

/** Prices, passengers and the outcome of one flight booking. Its address is secret, because it shows names and the airline's reference. */
export default async function FlightPage(props: PageProps<"/[lang]/order/[id]/flights/[key]">) {
  const { id, key, lang: l } = await props.params;
  const lang = asLang(l);
  const t = translator(lang);
  const [order, found] = await Promise.all([getOrder(id), getFlight(key)]);
  if (!order || !found || found.orderId !== id) notFound();
  // Notices a booking that was cut off by a restart. Does nothing while one is still running.
  const b = found.status === "booking" ? (await finishFlight(key).catch(() => null)) ?? found : found;
  const sp = await props.searchParams;
  const open = b.status === "priced" || b.status === "paying";
  const stale = open && (isStale(b) || !bookingOn());
  const plan = order.options?.find((o) => o.key === b.plan);
  const over = plan ? plan.total - b.planned + b.price.amount - order.check.budget : 0;
  const price = fmtExact(b.price.amount, b.price.currency, lang);
  const rule = (r: FareRule) => (!r ? t("the airline doesn't say; check its conditions") : !r.allowed ? t("not allowed") : r.fee && Number(r.fee.amount) > 0 ? t("allowed, for a fee of {amount}", { amount: `${r.fee.amount} ${r.fee.currency}` }) : r.fee ? t("allowed, without a fee") : t("allowed, a fee may apply"));
  const again = <BookFlightsButton orderId={id} plan={b.plan} again />;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-10">
      <p className="rounded-lg bg-amber-100 px-4 py-2 text-center text-xs font-semibold text-amber-900">{t("TEST BOOKING: no ticket is issued and no real money moves")}</p>
      <div>
        <h1 className="text-3xl font-bold">{b.status === "booked" ? t("Your flights are booked") : t("Book your flights")}</h1>
        <p className="mt-1 text-sm text-slate-600">{tripTitle(order.check, t)} · <Link href={href(lang, `/order/${id}`)} className={LINK}>{t("Back to your Blueprint")}</Link></p>
      </div>

      {sp.payment === "unpaid" && open && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{t("Your card wasn't held, so nothing was booked. You can try again.")}</p>}
      {sp.payment === "freed" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("That payment came from an older page, so we released it. Only this page counts.")}</p>}
      {sp.payment === "checking" && open && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("We couldn't reach the payment company. Please don't pay again: refresh this page in a few minutes.")}</p>}

      {b.status === "booking" && <div className="card" role="status"><AutoRefresh /><h2 className="text-lg font-semibold">{t("Booking your flights…")}</h2><p className="mt-2 text-sm text-slate-700">{t("Airlines can take up to two minutes. This page updates by itself. Please don't book these flights anywhere else.")}</p></div>}
      {b.status === "booked" && (
        <div className="card border-emerald-300 bg-emerald-50 text-sm text-emerald-950">
          <p>{t("Airline reference")}</p><p className="font-mono text-2xl font-bold">{b.booked?.airlineRef || "-"}</p>
          <p className="mt-2">{t("Passengers")}: <b>{b.names?.join(", ")}</b></p>
          <p>{t("Price paid")}: <b>{price}</b> · {t("Our reference")}: {b.ref}</p>
          <p className="mt-2">{b.mailedAt ? t("We've emailed this to {email}.", { email: b.email! }) : t("Save this page: we couldn't email it to you yet.")} {t("Don't share this link: it shows names and the airline's reference.")}</p>
        </div>
      )}
      {b.status === "unsure" && <div className="card border-amber-300 bg-amber-50 text-sm text-amber-950"><AutoRefresh seconds={30} /><h2 className="text-lg font-semibold">{t("We're still waiting for the airline's answer")}</h2><p className="mt-2">{t("Your flights may already be booked, so please don't book them again. Your card is held but not charged. Our team is checking, and we'll write to you. Our reference: {ref}", { ref: b.ref })}</p></div>}
      {b.status === "failed" && (
        <div className="card border-rose-300 bg-rose-50 text-sm text-rose-950">
          <h2 className="text-lg font-semibold">{t("Your flights weren't booked")}</h2>
          <p className="mt-2">{b.reason === "expired" ? t("The airline no longer offered this price when we booked.") : b.reason === "price" ? t("The airline changed the price while we were booking.") : t("The airline system refused the booking.")} {b.money === "freed" ? t("You weren't charged, and we released the hold on your card.") : t("You weren't charged. We're releasing the hold on your card.")}</p>
          {bookingOn() && again}
        </div>
      )}
      {stale && <div className="card text-sm"><h2 className="text-lg font-semibold">{t("This price has expired")}</h2><p className="mt-2">{t("Airlines keep a price for a short time only.")}</p>{bookingOn() && again}</div>}

      <section className="card text-sm">
        <h2 className="text-lg font-semibold">{b.carrier}</h2>
        <ol className="mt-3 space-y-3">
          {b.legs.map((leg, i) => (
            <li key={i}><b>{dayMonthYear(leg.times.date)}</b> · {t(CABIN_LABEL[leg.cabin])}
              <ul>{leg.flights!.map((f, j) => <li key={j}><span className="font-mono font-semibold">{f.flightNumber}</span> {f.airline}{f.operatedBy && ` (${t("operated by {airline}", { airline: f.operatedBy })})`} · {f.from} {f.departAt.slice(11)} → {f.to} {f.arriveAt.slice(11)}{f.arriveAt.slice(0, 10) !== f.departAt.slice(0, 10) && " (+1)"}</li>)}</ul>
            </li>
          ))}
        </ol>
        {open && !stale && <>
          <p className="mt-4 text-2xl font-bold">{price}</p>
          <p className="text-slate-600">{t("Tickets for everyone. Your Blueprint said {amount}.", { amount: fmt(b.planned, b.price.currency, lang) })} {t("We keep this price until {time}.", { time: dateTime(b.expiresAt, lang) })}</p>
          {over >= 1 && <p className="mt-2 rounded bg-amber-50 p-2 text-amber-900">{t("At this price, the whole plan is {amount} over your cap.", { amount: fmt(over, b.price.currency, lang) })}</p>}
        </>}
        <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">
          <li>{t("Checked bags included: {n}", { n: b.bags })}. {t("You can't add bags or choose seats here yet.")}</li>
          <li>{t("Changes before departure:")} {rule(b.change)}</li>
          <li>{t("Refund before departure:")} {rule(b.refund)}</li>
          {b.carriage.map((c) => <li key={c.airline}><a href={c.url} target="_blank" rel="noopener noreferrer" className={LINK}>{t("Conditions of carriage of {airline}", { airline: c.airline })}</a></li>)}
        </ul>
      </section>

      {open && !stale && <FlightForm bookingKey={b.key} ages={b.seats.map((s) => s.age)} passports={b.passports} price={price} email={order.details?.email ?? ""} countries={b.passports ? COUNTRIES[lang] : []} />}
    </div>
  );
}

/** Reads per-request data (bookings); render on demand. */
export const instant = false;
