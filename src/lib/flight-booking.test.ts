import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countSearch, SearchLimitError, searchUsage } from "./duffel-usage";
import { activeFlight, bookClaimed, claimFlight, confirmNotBooked, finishFlight, getFlight, listFlights, payFlights, priceFlights, tidyFlights } from "./flight-booking";
import { bookingOff } from "./flight-gate";
import { ageOn, parseTravellers, type Traveller } from "./flight-travellers";
import { readJson, mutateJson } from "./jsonfile";
import { createOrder } from "./providers/duffel-orders";
import { duffelOn } from "./providers/duffel-api";
import { contextFor, slicesFor } from "./trip";
import type { Order } from "./types";

const inMinutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
const out = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
const back = new Date(Date.now() + 95 * 864e5).toISOString().slice(0, 10);
const year = (n: number) => `${Number(back.slice(0, 4)) - n}-01-01`;

/** Duffel and Stripe as their documentation describes them. */
function suppliers() {
  const seg = (from: string, to: string, d: string, n: string) => ({ marketing_carrier: { name: "TAP", iata_code: "TP" }, marketing_carrier_flight_number: n, origin: { iata_code: from }, destination: { iata_code: to }, departing_at: `${d}T08:00:00`, arriving_at: `${d}T11:00:00` });
  const s = {
    offer: {
      id: "off_1", total_amount: "210.55", total_currency: "EUR", live_mode: false, expires_at: inMinutes(25), passenger_identity_documents_required: false,
      owner: { name: "TAP", iata_code: "TP", conditions_of_carriage_url: "https://tap.example/conditions" },
      conditions: { change_before_departure: { allowed: true, penalty_amount: "50.00", penalty_currency: "EUR" }, refund_before_departure: { allowed: false } },
      slices: [{ segments: [seg("LIS", "ROM", out, "1")] }, { segments: [seg("ROM", "LIS", back, "2")] }],
      passengers: [{ id: "pas_1", type: "adult", age: null as number | null }, { id: "pas_2", type: "infant_without_seat", age: 1 }],
    },
    orderAnswer: (): Response | Promise<Response> => Response.json({ data: { id: "ord_1", booking_reference: "ABC123", live_mode: false } }, { status: 201 }),
    found: [] as object[],
    orders: [] as Array<{ data: Record<string, unknown> }>,
    cards: {} as Record<string, string>, // payment intent -> status
    sent: [] as URLSearchParams[],
    captureFails: false,
  };
  let n = 0;
  vi.stubGlobal("fetch", vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const p = url.pathname;
    if (url.host === "api.duffel.com") {
      if (p === "/air/offer_requests") return Response.json({ data: { offers: [s.offer] } });
      if (p.startsWith("/air/offers/")) return Response.json({ data: s.offer });
      if (p === "/air/orders" && init.method === "POST") { s.orders.push(JSON.parse(init.body as string)); return s.orderAnswer(); }
      if (p === "/air/orders") return Response.json({ data: s.found });
    }
    if (url.host === "api.stripe.com") {
      const id = p.split("/").at(-1)!;
      if (p === "/v1/checkout/sessions") { s.sent.push(new URLSearchParams(String(init.body))); return Response.json({ id: `cs_${++n}`, url: `https://checkout.example/${n}` }); }
      if (p.startsWith("/v1/checkout/sessions/")) {
        const sent = s.sent[Number(id.slice(3)) - 1];
        const status = s.cards[`pi_${id}`];
        return Response.json({ client_reference_id: sent.get("client_reference_id"), payment_intent: status ? { id: `pi_${id}`, status, amount_capturable: Number(sent.get("line_items[0][price_data][unit_amount]")), currency: "eur" } : null });
      }
      const pi = p.split("/")[3];
      if (id === "capture") { if (s.captureFails) return Response.json({ error: { message: "down" } }, { status: 500 }); s.cards[pi] = "succeeded"; }
      if (id === "cancel") s.cards[pi] = "canceled";
      return Response.json({ id: pi, status: s.cards[pi] });
    }
    throw new Error(`unexpected ${input}`);
  }));
  return s;
}

const order = (): Order => {
  const leg = (from: string, to: string, date: string, n: number) => ({
    from, to, cabin: "economy" as const, summary: "", times: { date, depart: "08:00", arrive: "11:00", arriveDayOffset: 0, stops: 0 },
    flights: [{ airline: "TAP", airlineCode: "TP", flightNumber: `TP ${n}`, from, to, departAt: `${date}T08:00`, arriveAt: `${date}T11:00` }],
  });
  return {
    id: "o1", createdAt: inMinutes(-60), publishedAt: inMinutes(-30), status: "published", tier: "blueprint", lang: "en",
    check: { origin: "LIS", destination: "ROM", tripType: "single", stops: [{ code: "ROM", nights: 5 }], flightPattern: "return", extras: {}, departDate: out, days: 6, flexDays: 0, cabin: "economy", adults: 1, childAges: [1], rooms: 1, budget: 2000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday" },
    details: { email: "ann@example.com", name: "Ann", bags: 0 },
    options: [{ key: "balanced", title: "", total: 1500, underCapBy: 500, lines: [{ category: "flights", label: "", amount: 200 }], flight: { id: "x", carrier: "TAP", legs: [leg("LIS", "ROM", out, 1), leg("ROM", "LIS", back, 2)], price: 200, bagFeeEach: 60, bagsIncluded: 0, source: "duffel-test" } }],
  } as unknown as Order;
};
const people = (): Traveller[] => [
  { title: "ms", gender: "f", givenName: "Ann", familyName: "Silva", bornOn: year(40), email: "ann@example.com", phone: "+351912345678" },
  { title: "miss", gender: "f", givenName: "Bea", familyName: "Silva", bornOn: year(1) },
];
const urls = { returnUrl: "https://x.example/return", pageUrl: "https://x.example/page" };

let s: ReturnType<typeof suppliers>;
beforeEach(() => {
  for (const [k, v] of Object.entries({ DATA_DIR: mkdtempSync(path.join(tmpdir(), "tf-")), FLIGHT_BOOKING: "test", DUFFEL_ACCESS_TOKEN: "duffel_test_x", STRIPE_SECRET_KEY: "sk_test_x", RENDER: "", DEMO_PAYMENTS: "", DUFFEL_SEARCH_LIMIT: "", MAIL_HOST: "" })) vi.stubEnv(k, v);
  s = suppliers();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function priced(): Promise<string> {
  const r = await priceFlights("o1", order(), "balanced", "en");
  if (!("key" in r)) throw new Error(r.problem);
  return r.key;
}
/** Priced, passengers typed in, and the card held on Stripe's page. */
async function held(): Promise<{ key: string; ref: string }> {
  const key = await priced();
  expect(await payFlights(key, people(), urls)).toHaveProperty("url");
  const ref = (await getFlight(key))!.holds.at(-1)!.ref;
  s.cards[`pi_${ref}`] = "requires_capture";
  return { key, ref };
}

describe("the switch", () => {
  it("is off unless it is set to test, and never on for the live site or with a live key", () => {
    expect(bookingOff()).toBeNull();
    for (const [k, v] of [["FLIGHT_BOOKING", ""], ["FLIGHT_BOOKING", "live"], ["FLIGHT_BOOKING", "1"], ["RENDER", "true"], ["DUFFEL_ACCESS_TOKEN", "duffel_live_x"], ["DUFFEL_ACCESS_TOKEN", ""], ["STRIPE_SECRET_KEY", "sk_live_x"]]) {
      const before = process.env[k];
      vi.stubEnv(k, v);
      expect(bookingOff(), `${k}=${v}`).not.toBeNull();
      vi.stubEnv(k, before!);
    }
  });
  it("stops every step, and never orders with a live key", async () => {
    const { key } = await held();
    vi.stubEnv("FLIGHT_BOOKING", "");
    expect(await priceFlights("o1", order(), "balanced", "en")).toEqual({ problem: "closed" });
    expect(await payFlights(key, people(), urls)).toEqual({ problem: "closed" });
    vi.stubEnv("DUFFEL_ACCESS_TOKEN", "duffel_live_x");
    expect(duffelOn()).toBe(false);
    await expect(createOrder({ offerId: "off_1", amount: "1", currency: "EUR", passengers: [], flightRef: "x" })).rejects.toThrow("aren't allowed");
    expect(s.orders).toHaveLength(0);
  });
});

describe("a booking that works", () => {
  it("holds the card, orders once from our Balance, then charges the card", async () => {
    const { key, ref } = await held();
    expect(Object.fromEntries(s.sent[0])).toMatchObject({ "payment_intent_data[capture_method]": "manual", "payment_method_types[0]": "card", "line_items[0][price_data][unit_amount]": "21055" });
    expect(s.orders).toHaveLength(0);
    // The return page and Stripe's notice at the same time.
    const claims = await Promise.all([claimFlight(key, ref), claimFlight(key, ref)]);
    expect(claims.sort()).toEqual(["claimed", "known"]);
    await bookClaimed(key);
    await bookClaimed(key);
    expect(s.orders).toHaveLength(1);
    expect(s.orders[0].data).toMatchObject({ type: "instant", selected_offers: ["off_1"], payments: [{ type: "balance", amount: "210.55", currency: "EUR" }], passengers: [{ id: "pas_1", infant_passenger_id: "pas_2", born_on: year(40) }, { id: "pas_2", email: "ann@example.com", phone_number: "+351912345678" }] });
    const b = (await getFlight(key))!;
    expect(b).toMatchObject({ status: "booked", money: "taken", booked: { airlineRef: "ABC123" }, names: ["Ann Silva", "Bea Silva"] });
    expect(b.travellers).toBeUndefined(); // birth dates and passports aren't kept
    expect(s.cards[`pi_${ref}`]).toBe("succeeded");
    expect(await priceFlights("o1", order(), "balanced", "en")).toEqual({ problem: "active" });
  });
  it("keeps trying to charge a card after the booking, without booking again", async () => {
    const { key, ref } = await held();
    s.captureFails = true;
    await claimFlight(key, ref);
    await bookClaimed(key);
    expect(await getFlight(key)).toMatchObject({ status: "booked", money: "held", problem: expect.stringContaining("couldn't be charged") });
    s.captureFails = false;
    await tidyFlights();
    expect(await getFlight(key)).toMatchObject({ status: "booked", money: "taken" });
    expect(s.orders).toHaveLength(1);
  });
  it("turns another currency into the customer's, rounded up to the cent", async () => {
    Object.assign(s.offer, { total_amount: "100.00", total_currency: "GBP" });
    expect((await getFlight(await priced()))!.price).toEqual({ amount: 117, currency: "EUR" });
  });
});

describe("a booking that doesn't work", () => {
  const refuse = (code: string, status = 422) => () => Response.json({ errors: [{ code, message: "no" }], meta: { request_id: "r1" } }, { status });
  it.each([["price_changed", 422, "price"], ["offer_no_longer_available", 422, "expired"], ["insufficient_balance", 422, "other"], ["airline_down", 503, "other"]])("frees the card after %s", async (code, status, reason) => {
    s.orderAnswer = refuse(code, status);
    const { key, ref } = await held();
    await claimFlight(key, ref);
    await bookClaimed(key);
    expect(await getFlight(key)).toMatchObject({ status: "failed", reason, money: "freed" });
    expect(s.cards[`pi_${ref}`]).toBe("canceled");
    expect(await activeFlight("o1")).toBeNull(); // they can try again
  });
  it("sends nothing to Duffel when the customer paid after the price expired", async () => {
    const { key, ref } = await held();
    await mutateJson<Record<string, { expiresAt: string }>, void>("flight-bookings.json", {}, (all) => { all[key].expiresAt = inMinutes(-1); });
    await claimFlight(key, ref);
    await bookClaimed(key);
    expect(await getFlight(key)).toMatchObject({ status: "failed", reason: "expired", money: "freed" });
    expect(s.orders).toHaveLength(0);
  });
  it.each([
    ["202", () => Response.json({}, { status: 202 })], ["500", refuse("internal", 500)], ["504", refuse("airline_internal", 504)], ["a web page", () => new Response("<html>", { status: 403 })],
    ["an earlier try", refuse("order_creation_already_attempted")], ["no answer", () => Promise.reject(new Error("timeout"))],
  ])("doesn't guess after %s: no second order, and the card stays held", async (_, answer) => {
    s.orderAnswer = answer as () => Response;
    const { key, ref } = await held();
    await claimFlight(key, ref);
    await bookClaimed(key);
    await tidyFlights();
    expect(await getFlight(key)).toMatchObject({ status: "unsure", money: "held" });
    expect(s.cards[`pi_${ref}`]).toBe("requires_capture");
    expect(s.orders).toHaveLength(1);
    expect(await priceFlights("o1", order(), "balanced", "en")).toEqual({ problem: "active" });
  });
  it("finds the order later, but only its own", async () => {
    s.orderAnswer = () => Response.json({}, { status: 202 });
    const { key, ref } = await held();
    await claimFlight(key, ref);
    await bookClaimed(key);
    s.found = [{ id: "ord_9", booking_reference: "OTHER", metadata: { flight_ref: "FLT-OTHER" } }];
    await tidyFlights();
    expect((await getFlight(key))!.status).toBe("unsure");
    s.found.push({ id: "ord_2", booking_reference: "LATER1", metadata: { flight_ref: (await getFlight(key))!.ref } });
    await tidyFlights();
    expect(await getFlight(key)).toMatchObject({ status: "booked", money: "taken", booked: { airlineRef: "LATER1" } });
  });
  it("frees the card when a person says it wasn't booked", async () => {
    s.orderAnswer = () => Response.json({}, { status: 202 });
    const { key, ref } = await held();
    await claimFlight(key, ref);
    await bookClaimed(key);
    expect(await confirmNotBooked(key)).toMatchObject({ status: "failed", money: "freed" });
    await expect(confirmNotBooked(key)).rejects.toThrow("isn't waiting");
  });
  it("asks for a check after a restart in the middle of a booking", async () => {
    const { key, ref } = await held();
    await claimFlight(key, ref);
    expect((await finishFlight(key))!.status).toBe("booking");
    await mutateJson<Record<string, { statusAt: string }>, void>("flight-bookings.json", {}, (all) => { all[key].statusAt = inMinutes(-11); });
    expect((await finishFlight(key))!.status).toBe("unsure");
    expect(s.orders).toHaveLength(0);
  });
});

describe("before anything is booked", () => {
  it("does nothing until Stripe says the card is held, for the right amount", async () => {
    const { key, ref } = await held();
    s.cards[`pi_${ref}`] = "requires_payment_method";
    expect(await claimFlight(key, ref)).toBe("unpaid");
    expect(await claimFlight(key, "cs_other")).toBe("unpaid");
    s.cards[`pi_${ref}`] = "requires_capture";
    s.sent[0].set("line_items[0][price_data][unit_amount]", "100");
    expect(await claimFlight(key, ref)).toBe("unpaid");
  });
  it("shows a new price or new rules before it takes the card", async () => {
    const key = await priced();
    s.offer.total_amount = "250.00";
    expect(await payFlights(key, people(), urls)).toEqual({ problem: "changed" });
    expect((await getFlight(key))!.price.amount).toBe(250);
    s.offer.conditions.change_before_departure.allowed = false;
    expect(await payFlights(key, people(), urls)).toEqual({ problem: "changed" });
    expect(s.sent).toHaveLength(0);
    expect(await payFlights(key, people(), urls)).toHaveProperty("url");
  });
  it("frees a payment from an older page or a second booking of the same trip", async () => {
    const one = await held();
    await payFlights(one.key, people(), urls); // went back and started again
    expect(await claimFlight(one.key, one.ref)).toBe("freed");
    expect(s.cards[`pi_${one.ref}`]).toBe("canceled");
    const two = await held();
    const three = await held();
    expect(await claimFlight(two.key, two.ref)).toBe("claimed");
    expect(await claimFlight(three.key, three.ref)).toBe("freed");
  });
  it("refuses trips that aren't delivered, are cancelled, or whose flights we can't book", async () => {
    const no = async (patch: object) => priceFlights("o1", { ...order(), ...patch }, "balanced", "en");
    expect(await no({ status: "paid" })).toEqual({ problem: "closed" });
    expect(await no({ cancellation: { at: out } })).toEqual({ problem: "closed" });
    const o = order();
    o.options![0].flight.legs[1].cabin = "business";
    expect(await priceFlights("o1", o, "balanced", "en")).toEqual({ problem: "closed" });
    s.offer.slices[0].segments[0].marketing_carrier_flight_number = "99";
    expect(await no({})).toEqual({ problem: "gone" });
  });
  it("deletes prices nobody used", async () => {
    await priced();
    await tidyFlights();
    expect(await listFlights()).toHaveLength(1);
    await tidyFlights(Date.now() + 25 * 36e5);
    expect(await listFlights()).toHaveLength(0);
  });
});

describe("passengers", () => {
  it("are checked before the airline sees them", async () => {
    const ok = { ...people()[0], phone: "+351 912 345-678" };
    const check = (p: object, ages: Array<number | null> = [null], passports = false) => parseTravellers([{ ...ok, ...p }], ages, passports, back);
    expect(check({})).toMatchObject({ list: [{ phone: "+351912345678" }] });
    expect(check({ givenName: "João-André", familyName: "D'Água" })).toHaveProperty("list");
    expect([check({ familyName: "Silva2" }), check({ bornOn: "2000-02-30" }), check({ phone: "912345678" }), check({ email: undefined }), check({}, [null], true), check({ passport: { number: "AB12345", country: "PT", expires: out } }, [null], true)])
      .toEqual(["familyName", "bornOn", "phone", "email", "passport", "passport"].map((field) => ({ index: 0, field })));
    expect(check({ passport: { number: "ab12345", country: "PT", expires: "2099-01-01" } }, [null], true)).toMatchObject({ list: [{ passport: { number: "AB12345" } }] });
  });
  it("must have the age the price is for on the last flight", async () => {
    expect([ageOn("2010-05-10", "2027-05-09"), ageOn("2010-05-10", "2027-05-10")]).toEqual([16, 17]);
    const key = await priced();
    const [ann, bea] = people();
    expect(await payFlights(key, [ann, { ...bea, bornOn: year(3) }], urls)).toEqual({ problem: "age", name: "Bea", age: 3 });
    expect(await payFlights(key, [{ ...ann, bornOn: year(12) }, bea], urls)).toMatchObject({ problem: "age", name: "Ann" });
  });
});

describe("the limit on searches", () => {
  it("keeps the last fifth for customers who paid, and starts again each month", async () => {
    vi.stubEnv("DUFFEL_SEARCH_LIMIT", "10");
    const jan = new Date("2027-01-31T12:00:00Z");
    for (let i = 0; i < 8; i++) await countSearch(false, jan);
    await expect(countSearch(false, jan)).rejects.toThrow(SearchLimitError);
    expect((await searchUsage(jan)).state).toBe("free_stopped");
    await countSearch(true, jan);
    await countSearch(true, jan);
    await expect(countSearch(true, jan)).rejects.toThrow(SearchLimitError);
    expect(await searchUsage(jan)).toMatchObject({ used: 10, state: "stopped" });
    await countSearch(false, new Date("2027-02-01T12:00:00Z"));
    expect(await readJson("duffel-searches.json", {})).toEqual({ "2027-01": { test: 10 }, "2027-02": { test: 1 } });
  });
  it("is 1,500 for a live key and none for a test key, unless it is set", async () => {
    expect((await searchUsage()).limit).toBeNull();
    vi.stubEnv("DUFFEL_ACCESS_TOKEN", "duffel_live_x");
    expect(await searchUsage()).toMatchObject({ limit: 1500, freeLimit: 1200 });
  });
  it("shows our own estimates once it is reached", async () => {
    vi.resetModules(); // the provider is chosen when the site starts
    const fresh = (await import("./providers")).flights;
    const ctx = contextFor(order().check);
    const slices = slicesFor(order().check, ctx.itinerary, "economy", "economy");
    expect((await fresh.search(ctx, slices))[0].source).toBe("duffel-test");
    vi.stubEnv("DUFFEL_SEARCH_LIMIT", "1");
    const calls = vi.mocked(fetch).mock.calls.length;
    expect((await fresh.search(ctx, slices))[0].source).toContain("estimate");
    expect(vi.mocked(fetch).mock.calls).toHaveLength(calls);
  });
});
