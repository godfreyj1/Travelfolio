/**
 * Booking the flights of a delivered Blueprint with us. Guide and launch conditions: docs/FLIGHT-BOOKING.md.
 *
 *   priced -> paying -> booking -> booked | failed | unsure
 *
 * The customer's card is only held at checkout. We then order from Duffel, and charge the card once Duffel confirms,
 * or free it if Duffel refuses. Each step is claimed inside one file change, so the return page and Stripe's notice
 * arriving together can't book twice. When we don't know whether a booking worked, nothing is retried or freed by itself.
 *
 * Kept apart from orders.json: this money isn't our fee, so it must not reach receipts, VAT or the daily sales.
 */
import { randomBytes, randomInt } from "crypto";
import { flightMail } from "@/content/emails";
import { translator } from "@/i18n";
import { audit } from "./audit";
import { eurTo, fmtExact } from "./currency";
import { isDelivered } from "./deliver";
import { bookingOn } from "./flight-gate";
import { ageOn, fitsOffer, type Traveller } from "./flight-travellers";
import { asLang, type Lang } from "./i18n";
import { mutateJson, readJson, serial } from "./jsonfile";
import { mailProblem, plainText, sendMail } from "./mail";
import { finishHold, readHold, startHold, type Hold } from "./payments";
import { checkedBags, findOffer, inEuro, type DuffelOffer } from "./providers/duffel";
import { createOrder, findOrder, getOffer, type Booked, type OrderPassenger } from "./providers/duffel-orders";
import { contextFor } from "./trip";
import type { Currency, FlightLeg, Money, Order, PlanOption } from "./types";

const FILE = "flight-bookings.json";
const MINUTE = 60_000;
/** Too little time left to type in the passengers and pay. */
const MIN_LEFT = 5 * MINUTE;
/** Longer than an order can take, so one that is still running isn't called stuck. */
const STUCK = 10 * MINUTE;

export type FlightStatus = "priced" | "paying" | "booking" | "booked" | "failed" | "unsure";
/** What a change or refund costs, as the airline told Duffel. */
export type FareRule = { allowed: true; fee?: { amount: string; currency: string } } | { allowed: false } | null;
export type FailReason = "expired" | "price" | "other";

export interface FlightBooking {
  key: string; // secret: the address of the booking's page
  ref: string; // FLT-..., for staff, Duffel and Stripe
  orderId: string;
  plan: PlanOption["key"];
  lang: Lang;
  createdAt: string;
  status: FlightStatus;
  statusAt: string;
  offerId: string;
  expiresAt: string;
  fare: { amount: string; currency: string }; // what we pay Duffel
  price: Money; // what the customer pays
  planned: number; // the tickets in the Blueprint
  carrier: string;
  legs: FlightLeg[];
  bags: number;
  change: FareRule;
  refund: FareRule;
  carriage: Array<{ airline: string; url: string }>;
  passports: boolean;
  seats: Array<{ id: string; age: number | null }>; // one per traveller, null for adults
  email?: string;
  agreedAt?: string;
  travellers?: OrderPassenger[]; // deleted as soon as the booking has an outcome
  names?: string[];
  holds: Hold[];
  money?: "held" | "taken" | "freed";
  booked?: Booked;
  reason?: FailReason;
  problem?: string; // for staff
  mailedAt?: string;
}
type All = Record<string, FlightBooking>;

const ACTIVE: FlightStatus[] = ["booking", "booked", "unsure"];
const now = () => new Date().toISOString();

export async function getFlight(key: string): Promise<FlightBooking | null> {
  const all = await readJson<All>(FILE, {});
  return Object.hasOwn(all, key) ? all[key] : null;
}
export const listFlights = async () => Object.values(await readJson<All>(FILE, {})).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
/** The booking that counts for an order: made, being made, or maybe made. */
export const activeFlight = async (orderId: string) => (await listFlights()).find((b) => b.orderId === orderId && ACTIVE.includes(b.status)) ?? null;
export const isStale = (b: FlightBooking, at = Date.now()) => Date.parse(b.expiresAt) - at < MIN_LEFT;

/** Changes one booking if it still is in the expected state. Null when it isn't. */
function change(key: string, when: (b: FlightBooking, all: All) => boolean, patch: (b: FlightBooking) => Partial<FlightBooking>): Promise<FlightBooking | null> {
  return mutateJson<All, FlightBooking | null>(FILE, {}, (all) => {
    const b = Object.hasOwn(all, key) ? all[key] : undefined;
    if (!b || !when(b, all)) return null;
    const p = patch(b);
    return (all[key] = { ...b, ...p, ...(p.status && p.status !== b.status ? { statusAt: now() } : {}) });
  });
}

/** Flights our supplier named, on one ticket. Mixed cabins are separate tickets, which we don't book yet. */
export const canBook = (o: PlanOption) => o.flight.source.startsWith("duffel") && o.flight.legs.length > 0
  && o.flight.legs.every((l) => l.cabin === o.flight.legs[0].cabin && Boolean(l.flights?.length));

/** To the cent, rounded up, with nothing added. Null when we have no exchange rate. */
function customerPrice(fare: FlightBooking["fare"], currency: Currency): number | null {
  if (fare.currency === currency) return Number(fare.amount);
  const eur = inEuro(Number(fare.amount), fare.currency);
  return eur === null ? null : Math.ceil(Number((eur * eurTo(currency) * 100).toFixed(4))) / 100;
}

const rule = (c: { allowed?: boolean; penalty_amount?: string | null; penalty_currency?: string | null } | null | undefined): FareRule =>
  !c || typeof c.allowed !== "boolean" ? null : !c.allowed ? { allowed: false }
    : { allowed: true, ...(c.penalty_amount && c.penalty_currency ? { fee: { amount: c.penalty_amount, currency: c.penalty_currency } } : {}) };

/** Every airline on the ticket whose conditions the customer has to accept. */
function carriageOf(offer: DuffelOffer): FlightBooking["carriage"] {
  const all = [offer.owner, ...offer.slices.flatMap((s) => s.segments.flatMap((x) => [x.marketing_carrier, x.operating_carrier]))];
  return [...new Map(all.flatMap((c) => (c?.conditions_of_carriage_url?.startsWith("https://") ? [[c.name, { airline: c.name, url: c.conditions_of_carriage_url }] as const] : []))).values()];
}

const fresh = (offer: DuffelOffer, price: number) => ({
  expiresAt: offer.expires_at!, fare: { amount: offer.total_amount, currency: offer.total_currency }, bags: checkedBags(offer),
  change: rule(offer.conditions?.change_before_departure), refund: rule(offer.conditions?.refund_before_departure),
  passports: offer.passenger_identity_documents_required === true, price,
});

const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // nothing that looks alike
const newRef = () => `FLT-${Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;

export type PriceAnswer = { key: string } | { problem: "closed" | "active" | "gone" };

/** Asks Duffel for today's price of the flights in one plan. Counts as a search. */
export async function priceFlights(orderId: string, order: Order | null, plan: string, lang: Lang): Promise<PriceAnswer> {
  const o = order?.options?.find((x) => x.key === plan);
  if (!bookingOn() || !order || !o || order.status !== "published" || order.cancellation || !isDelivered(order) || !canBook(o)) return { problem: "closed" };
  if (order.check.childAges.filter((a) => a < 2).length > order.check.adults || order.check.departDate <= now().slice(0, 10)) return { problem: "closed" };
  if (await activeFlight(orderId)) return { problem: "active" };
  const found = await findOffer(contextFor(order.check, order.details), o.flight.legs, o.flight.bagFeeEach);
  const offer = found?.offer;
  const price = offer && customerPrice({ amount: offer.total_amount, currency: offer.total_currency }, order.check.currency);
  const seats = offer?.passengers?.flatMap((p) => (p.id ? [{ id: p.id, age: p.age ?? null }] : [])) ?? [];
  if (!offer?.expires_at || !price || offer.live_mode === true || seats.length !== order.check.adults + order.check.childAges.length) return { problem: "gone" };
  const { price: amount, ...rest } = fresh(offer, price);
  const b: FlightBooking = {
    key: randomBytes(18).toString("base64url"), ref: newRef(), orderId, plan: o.key, lang, createdAt: now(), status: "priced", statusAt: now(),
    offerId: offer.id, ...rest, price: { amount, currency: order.check.currency },
    planned: o.flight.price,
    carrier: o.flight.carrier, legs: o.flight.legs, carriage: carriageOf(offer), seats, holds: [],
  };
  await mutateJson<All, void>(FILE, {}, (all) => { all[b.key] = b; });
  return { key: b.key };
}

const toPassengers = (b: FlightBooking, list: Traveller[]): OrderPassenger[] => {
  const babies = b.seats.filter((s) => s.age !== null && s.age < 2).map((s) => s.id);
  const lead = list.find((_, i) => b.seats[i].age === null)!;
  return list.map((p, i) => {
    const adult = b.seats[i].age === null;
    return {
      id: b.seats[i].id, title: p.title, gender: p.gender, given_name: p.givenName, family_name: p.familyName, born_on: p.bornOn,
      email: p.email ?? lead.email!, phone_number: p.phone ?? lead.phone!,
      ...(adult && babies.length ? { infant_passenger_id: babies.shift() } : {}), // each baby travels with its own adult
      ...(b.passports ? { identity_documents: [{ type: "passport" as const, unique_identifier: p.passport!.number, issuing_country_code: p.passport!.country, expires_on: p.passport!.expires }] } : {}),
    };
  });
};

export type PayAnswer = { url: string } | { problem: "closed" | "active" | "expired" | "changed" } | { problem: "age"; name: string; age: number };

/** Checks the price once more, then sends the customer to hold their card. Nothing is booked yet. */
export async function payFlights(key: string, list: Traveller[], urls: { returnUrl: string; pageUrl: string }): Promise<PayAnswer> {
  const b = await getFlight(key);
  if (!bookingOn() || !b || !["priced", "paying"].includes(b.status)) return { problem: "closed" };
  if (await activeFlight(b.orderId)) return { problem: "active" };
  if (isStale(b)) return { problem: "expired" };
  const lastDay = b.legs[b.legs.length - 1].times.date;
  const wrong = fitsOffer(b.seats.map((s) => s.age), list, lastDay);
  if (wrong >= 0) return { problem: "age", name: list[wrong].givenName, age: ageOn(list[wrong].bornOn, lastDay) };
  const offer = await getOffer(b.offerId);
  const price = offer && customerPrice({ amount: offer.total_amount, currency: offer.total_currency }, b.price.currency);
  if (!offer?.expires_at || !price || offer.live_mode === true) return { problem: "expired" };
  const { price: amount, ...rest } = fresh(offer, price);
  // The customer agrees to this price and these rules, so any difference goes back to them first.
  const same = (x: object) => JSON.stringify(x);
  if (same({ ...rest, expiresAt: 0, amount }) !== same({ expiresAt: 0, fare: b.fare, bags: b.bags, change: b.change, refund: b.refund, passports: b.passports, amount: b.price.amount })) {
    await change(key, (x) => ["priced", "paying"].includes(x.status), (x) => ({ ...rest, price: { ...x.price, amount }, status: "priced" }));
    return { problem: "changed" };
  }
  const t = translator(b.lang);
  const lead = toPassengers(b, list);
  const email = lead.find((_, i) => b.seats[i].age === null)!.email;
  const { url, hold } = await startHold({
    flightRef: b.ref, ...b.price, email, lang: b.lang, ...urls,
    name: `${t("Flights")}: ${b.legs.map((l) => `${l.from}–${l.to}`).join(", ")}`,
  });
  const saved = await change(key, (x) => ["priced", "paying"].includes(x.status) && x.price.amount === b.price.amount, (x) => ({
    status: "paying", expiresAt: rest.expiresAt, holds: [...x.holds, hold], travellers: lead, names: lead.map((p) => `${p.given_name} ${p.family_name}`), email, agreedAt: now(),
  }));
  return saved ? { url } : { problem: "changed" };
}

export const findByHold = async (ref: string) => (await listFlights()).find((b) => b.holds.some((h) => h.ref === ref)) ?? null;

/**
 * After checkout: checks the card is held, and claims the booking. "claimed" is returned exactly once, and then
 * bookClaimed must run. A hold we can't use, such as from an older tab, is freed straight away.
 */
export async function claimFlight(key: string, holdRef: string): Promise<"claimed" | "known" | "unpaid" | "freed"> {
  const b = await getFlight(key);
  const hold = b?.holds.find((h) => h.ref === holdRef);
  if (!b || !hold) return "unpaid";
  const isIt = (x: FlightBooking) => Boolean(x.money) && x.holds.at(-1)?.ref === holdRef;
  if (isIt(b)) return "known";
  const held = await readHold(b.ref, hold);
  if (!held) return "unpaid";
  const claimed = await change(key, (x, all) => x.status === "paying" && !x.money && x.holds.at(-1)?.ref === holdRef
    && !Object.values(all).some((y) => y.orderId === x.orderId && y.key !== key && ACTIVE.includes(y.status)),
  (x) => ({ status: "booking", money: "held", holds: x.holds.map((h) => (h.ref === holdRef ? { ...h, intent: held.intent } : h)) }));
  if (claimed) return "claimed";
  const latest = await getFlight(key);
  if (latest && isIt(latest)) return "known";
  await finishHold({ ...hold, intent: held.intent }, "cancel");
  await audit("system", `Freed a card payment for flights ${b.ref} that came from an older page`, b.orderId);
  return "freed";
}

/** Duffel's codes that the customer can do something about (duffel.com/docs/api/overview/errors). */
const REASONS: Record<string, FailReason> = { price_changed: "price", offer_expired: "expired", offer_no_longer_available: "expired" };

/** Orders the flights. Only for the caller that got "claimed". */
export async function bookClaimed(key: string): Promise<void> {
  const b = await getFlight(key);
  if (!b || b.status !== "booking" || !b.travellers) return;
  // Paying took longer than the airline keeps the price: nothing was sent, so it certainly isn't booked.
  const answer = Date.parse(b.expiresAt) <= Date.now() ? { kind: "refused" as const, code: "offer_expired", message: "The offer expired before the customer paid" }
    : await createOrder({ offerId: b.offerId, ...b.fare, passengers: b.travellers, flightRef: b.ref });
  if (answer.kind === "booked") await markBooked(key, answer);
  else if (answer.kind === "refused") await markFailed(key, answer.message, REASONS[answer.code] ?? "other");
  else await markUnsure(key, answer.message);
  await finishFlight(key);
}

async function markBooked(key: string, booked: Booked) {
  const b = await change(key, (x) => x.status === "booking" || x.status === "unsure", () => ({ status: "booked", booked, travellers: undefined, problem: undefined }));
  if (b) await audit("system", `Flights ${b.ref} booked with Duffel (${booked.duffelId})`, b.orderId);
}
async function markFailed(key: string, problem: string, reason: FailReason) {
  const b = await change(key, (x) => x.status === "booking" || x.status === "unsure", () => ({ status: "failed", reason, problem, travellers: undefined }));
  if (b) await audit("system", `Flights ${b.ref} not booked: ${problem}`, b.orderId);
}
async function markUnsure(key: string, problem: string) {
  const b = await change(key, (x) => x.status === "booking", () => ({ status: "unsure", problem, travellers: undefined }));
  if (b) await audit("system", `Flights ${b.ref} may or may not be booked. Look in the Duffel dashboard. ${problem}`, b.orderId);
}

/** What is left to do for a booking: look it up, charge or free the card, send the email. Safe to repeat. */
export function finishFlight(key: string): Promise<FlightBooking | null> {
  return serial(`flight-${key}`, async () => {
    let b = await getFlight(key);
    if (!b) return null;
    if (b.status === "booking" && Date.now() - Date.parse(b.statusAt) > STUCK) {
      await markUnsure(key, "The site stopped while it was booking");
      b = (await getFlight(key))!;
    }
    if (b.status === "unsure") {
      const found = await findOrder(b.offerId, b.ref);
      if (found) await markBooked(key, found);
      b = (await getFlight(key))!;
    }
    if (b.money === "held" && (b.status === "booked" || b.status === "failed")) {
      const how = b.status === "booked" ? "capture" : "cancel";
      try {
        await finishHold(b.holds.at(-1)!, how);
        b = (await change(key, () => true, () => ({ money: how === "capture" ? "taken" : "freed", ...(how === "capture" ? { problem: undefined } : {}) })))!;
      } catch (e) {
        b = (await change(key, () => true, () => ({ problem: `${how === "capture" ? "Booked, but the card couldn't be charged" : "Not booked, but the card couldn't be released"}: ${(e as Error).message}` })))!;
      }
    }
    if (b.status === "booked" && !b.mailedAt && b.email && !mailProblem()) {
      try {
        const t = translator(b.lang);
        await sendMail(b.email, flightMail(asLang(b.lang), {
          airlineRef: b.booked!.airlineRef, flightRef: b.ref, names: b.names!.map(plainText), price: fmtExact(b.price.amount, b.price.currency, b.lang), pagePath: flightPath(b),
          flights: b.legs.flatMap((l) => l.flights!).map((f) => plainText(`${f.flightNumber} ${f.airline}${f.operatedBy ? ` (${t("operated by {airline}", { airline: f.operatedBy })})` : ""}, ${f.from} ${shown(f.departAt)} → ${f.to} ${shown(f.arriveAt)}`)),
        }), asLang(b.lang));
        b = (await change(key, () => true, () => ({ mailedAt: now() })))!;
      } catch (e) {
        console.error("[mail] flights", b.ref, (e as Error).message.replace(/\S+@\S+/g, "(email)"));
      }
    }
    return b;
  });
}

const shown = (at: string) => `${at.slice(8, 10)}/${at.slice(5, 7)}/${at.slice(0, 4)} ${at.slice(11, 16)}`;
export const flightPath = (b: Pick<FlightBooking, "orderId" | "key">) => `/order/${b.orderId}/flights/${b.key}`;

/** A person looked in the Duffel dashboard and there is no booking. */
export async function confirmNotBooked(key: string): Promise<FlightBooking | null> {
  const b = await getFlight(key);
  if (b?.status !== "unsure") throw new Error("This booking isn't waiting for a check.");
  if (await findOrder(b.offerId, b.ref)) return finishFlight(key);
  await markFailed(key, "Staff found no booking at Duffel", "other");
  return finishFlight(key);
}

const needsWork = (b: FlightBooking) => b.status === "booking" || b.status === "unsure" || b.money === "held" || (b.status === "booked" && !b.mailedAt);
/** For the admin area: a person should look. */
export const needsPerson = (b: FlightBooking) => b.status === "unsure" || (b.money === "held" && Boolean(b.problem) && (b.status === "booked" || b.status === "failed"));

/** Every few minutes: finishes what was interrupted, and deletes prices nobody used after a day and failed tries after 30 days. */
export async function tidyFlights(at = Date.now()): Promise<void> {
  const all = await listFlights();
  for (const b of all.filter(needsWork)) await finishFlight(b.key).catch((e) => console.error("[flights]", b.ref, (e as Error).message));
  const old = (b: FlightBooking) => at - Date.parse(b.statusAt) > (b.status === "failed" ? 30 : 1) * 864e5
    && (b.status === "priced" || b.status === "paying" || (b.status === "failed" && b.money !== "held"));
  if (all.some(old)) await mutateJson<All, void>(FILE, {}, (x) => { for (const b of Object.values(x)) if (old(b)) delete x[b.key]; });
}
