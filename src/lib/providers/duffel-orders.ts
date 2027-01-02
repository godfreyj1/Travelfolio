/**
 * Booking a flight through Duffel, paid from our Duffel Balance. Test mode only.
 * What each answer means: https://duffel.com/docs/api/overview/response-handling/order-and-booking-creation
 */
import { duffelFetch, duffelMode } from "./duffel-api";
import type { DuffelOffer } from "./duffel";

export interface OrderPassenger {
  id: string; // from the offer
  title: string;
  gender: "m" | "f";
  given_name: string;
  family_name: string;
  born_on: string;
  email: string;
  phone_number: string;
  infant_passenger_id?: string;
  identity_documents?: Array<{ type: "passport"; unique_identifier: string; issuing_country_code: string; expires_on: string }>;
}

/** The offer as it is now, or null when it can no longer be booked. */
export async function getOffer(id: string): Promise<DuffelOffer | null> {
  const res = await duffelFetch("GET", `/air/offers/${encodeURIComponent(id)}`);
  if ([404, 410, 422].includes(res.status)) return null;
  if (!res.ok) throw new Error(`Duffel ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { data: DuffelOffer }).data;
}

interface DuffelOrder { id?: string; booking_reference?: string; live_mode?: boolean; metadata?: Record<string, string> | null }
export interface Booked { kind: "booked"; duffelId: string; airlineRef: string }
/** refused: certainly not booked. unsure: it may be booked, so never try again and never free the card before a person has looked. */
export type OrderAnswer = Booked | { kind: "refused"; code: string; message: string } | { kind: "unsure"; message: string };

const bookedFrom = (o: DuffelOrder): Booked => ({ kind: "booked", duffelId: o.id!, airlineRef: o.booking_reference ?? "" });
/** Every booking has its own offer request, so these mean that an earlier try of ours may have worked. */
const MAYBE_BOOKED = ["order_creation_already_attempted", "offer_request_already_booked"];
const NOT_BOOKED = ["order_not_created"];

/** Called once per booking. Never throws for anything that happens after the request has left. */
export async function createOrder(o: { offerId: string; amount: string; currency: string; passengers: OrderPassenger[]; flightRef: string }): Promise<OrderAnswer> {
  if (duffelMode() === "live") throw new Error("Real flight bookings aren't allowed yet");
  let res: Response;
  let text: string;
  try {
    res = await duffelFetch("POST", "/air/orders", {
      type: "instant",
      selected_offers: [o.offerId],
      payments: [{ type: "balance", amount: o.amount, currency: o.currency }],
      passengers: o.passengers,
      metadata: { flight_ref: o.flightRef },
    }, 135_000); // airlines can take two minutes
    text = await res.text();
  } catch (e) {
    return { kind: "unsure", message: `No answer from Duffel: ${(e as Error).message}` };
  }
  let json: { data?: DuffelOrder; errors?: Array<{ code?: string; title?: string; message?: string }>; meta?: { request_id?: string } } = {};
  try { json = JSON.parse(text); } catch { /* not Duffel's own answer */ }
  if (res.ok && res.status !== 202 && json.data?.id) return bookedFrom(json.data);
  const err = json.errors?.[0];
  const code = err?.code ?? "";
  const message = `Duffel ${res.status} ${code} ${err?.message ?? err?.title ?? ""}${json.meta?.request_id ? ` (request ${json.meta.request_id})` : ""}`.replace(/\s+/g, " ");
  const clientError = res.status >= 400 && res.status < 500 && res.status !== 408 && Boolean(err);
  const refused = !MAYBE_BOOKED.includes(code) && (NOT_BOOKED.includes(code) || res.status === 503 || clientError);
  return refused ? { kind: "refused", code, message } : { kind: "unsure", message };
}

/** Looks for the order of a booking we aren't sure about. Null isn't proof: Duffel says it can take hours to appear. */
export async function findOrder(offerId: string, flightRef: string): Promise<Booked | null> {
  const res = await duffelFetch("GET", `/air/orders?offer_id=${encodeURIComponent(offerId)}`);
  if (!res.ok) throw new Error(`Duffel ${res.status}: ${await res.text()}`);
  const list = ((await res.json()) as { data?: DuffelOrder[] }).data ?? [];
  const mine = list.find((x) => x.id && x.metadata?.flight_ref === flightRef);
  return mine ? bookedFrom(mine) : null;
}
