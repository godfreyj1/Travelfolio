import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { contextFor, normalizeCheck } from "../trip";
import type { BlueprintDetails, BudgetCheckInput, PlanOption } from "../types";
import { flightLinks } from "./flight-links";
import { freeLimit, ignavFlights, ignavOn, ignavUsed, repriceIgnav, ticketsFrom, travellers, withTickets } from "./ignav";
import type { Slice } from "./types";

// Shortened from real answers in Ignav's playground, 2 January 2027.
const seg = (code: string, no: string, from: string, dep: string, to: string, arr: string, name = code) => ({
  marketing_carrier_code: code, marketing_carrier_name: name, flight_number: no, operating_carrier_name: null,
  departure_airport: from, departure_time_local: `${dep}:00`, arrival_airport: to, arrival_time_local: `${arr}:00`, cabin_class: "economy",
});
const taagOut = { carrier: "Taag", segments: [seg("DT", "578", "JNB", "2027-04-12T16:40", "NBJ", "2027-04-12T19:20", "Taag"), seg("DT", "650", "NBJ", "2027-04-12T23:55", "LIS", "2027-04-13T07:10", "Taag")] };
const taagBack = { carrier: "Taag", segments: [seg("DT", "651", "LIS", "2027-04-20T11:00", "JNB", "2027-04-20T22:00", "Taag")] };
const fare = (id: string, amount: number, legs: unknown[], more = {}) => ({ ignav_id: id, price: { amount, currency: "ZAR", status: "verified" }, legs, ...more });

const check = (over: Partial<BudgetCheckInput> = {}) => normalizeCheck({
  origin: "JNB", destination: "LIS", tripType: "single", stops: [], flightPattern: "return", extras: { insurance: false, dailySpend: false, seats: false },
  departDate: "2027-04-12", days: 9, flexDays: 0, cabin: "economy", adults: 2, childAges: [], rooms: 1, budget: 90000, currency: "ZAR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday", ...over,
});
const paid = { email: "a@example.com", bags: 1, maxStops: 2 } as BlueprintDetails;
const slices = (cabins: Array<Slice["cabin"]> = ["economy", "economy"]): Slice[] => [
  { from: "JNB", to: "LIS", date: "2027-04-12", cabin: cabins[0], longHaul: true }, { from: "LIS", to: "JNB", date: "2027-04-20", cabin: cabins[1], longHaul: true },
];

const sent = vi.fn();
const answer = (...replies: unknown[]) => { for (const r of replies) sent.mockResolvedValueOnce(r instanceof Response ? r : Response.json(r)); };
const body = (n = 0) => JSON.parse(sent.mock.calls[n][1].body);

beforeEach(async () => {
  sent.mockReset();
  vi.stubGlobal("fetch", sent);
  vi.stubEnv("DATA_DIR", await fs.mkdtemp(path.join(os.tmpdir(), "tf-ignav-")));
  vi.stubEnv("IGNAV_API_KEY", "key");
  vi.stubEnv("FLIGHT_SUPPLIER", "ignav");
  vi.stubEnv("IGNAV_FREE_LIMIT", "");
});

describe("switch", () => {
  it("stays off with only the key", () => {
    expect(ignavOn()).toBe(true);
    vi.stubEnv("FLIGHT_SUPPLIER", "");
    expect(ignavOn()).toBe(false);
  });
});

describe("search", () => {
  it("names the flights and keeps the price for the whole party", async () => {
    answer({ itineraries: [fare("a", 31000, [taagOut, taagBack], { bags: { checked: 2 } })] });
    const [o] = await ignavFlights.search(contextFor(check(), paid), slices());
    expect(o).toMatchObject({ price: 31000, carrier: "Taag", bagsIncluded: 2, stops: 1, source: "ignav" });
    expect(o.separate).toBeUndefined();
    expect(o.legs[0].flights!.map((f) => f.flightNumber)).toEqual(["DT 578", "DT 650"]);
    expect(o.legs[0].times).toMatchObject({ date: "2027-04-12", depart: "16:40", arrive: "07:10", arriveDayOffset: 1, minConnectionMinutes: 275 });
    expect(body()).toMatchObject({ adults: 2, market: "ZA", cabin_class: "economy", allow_mixed_carriers: false, legs: [{ origin: "JNB", destination: "LIS", departure_date: "2027-04-12" }, { origin: "LIS" }] });
    expect(await ignavUsed()).toBe(1);
  });

  it("leaves out unverified prices, flights without a number and short connections", async () => {
    const short = { carrier: "Taag", segments: [taagOut.segments[0], { ...taagOut.segments[1], departure_time_local: "2027-04-12T20:30:00" }] };
    answer({ itineraries: [
      fare("a", 1, [taagOut, taagBack], { price: { amount: 1, currency: "ZAR", status: "unverified" } }),
      fare("b", 2, [{ segments: [{ ...taagBack.segments[0], flight_number: null }] }, taagBack]),
      fare("c", 3, [short, taagBack]), fare("d", 4, [taagOut, taagBack]),
    ] });
    expect((await ignavFlights.search(contextFor(check(), paid), slices())).map((o) => o.id)).toEqual(["d"]);
  });

  it("prices different cabins as separate tickets", async () => {
    answer({ itineraries: [fare("out", 40000, [taagOut])] }, { itineraries: [fare("back", 9000, [taagBack])] });
    const [o] = await ignavFlights.search(contextFor(check(), paid), slices(["business", "economy"]));
    expect(o).toMatchObject({ id: "out+back", price: 49000, separate: true });
    expect([body(0).cabin_class, body(1).cabin_class]).toEqual(["business", "economy"]);
  });

  it("counts travellers the way Ignav does", () => {
    expect(travellers({ adults: 1, childAges: [0, 1, 5, 12] })).toEqual({ adults: 2, children: 1, infants_on_lap: 2, infants_in_seat: 0 });
    expect(travellers({ adults: 1, childAges: [0, 1] })).toMatchObject({ infants_on_lap: 1, infants_in_seat: 1 });
  });

  it("stops free checks at the limit, but never a paid Blueprint", async () => {
    vi.stubEnv("IGNAV_FREE_LIMIT", "1");
    sent.mockImplementation(async () => Response.json({ itineraries: [fare("a", 31000, [taagOut, taagBack])] }));
    expect(await ignavFlights.search(contextFor(check()), slices())).toHaveLength(1);
    expect(await ignavFlights.search(contextFor(check()), slices())).toHaveLength(0);
    expect(await ignavFlights.search(contextFor(check(), paid), slices())).toHaveLength(1);
    expect(sent).toHaveBeenCalledTimes(2);
    vi.stubEnv("IGNAV_FREE_LIMIT", "");
    expect(freeLimit()).toBe(5000);
  });

  it("tries once more when Ignav is busy, and doesn't count the failure", async () => {
    answer(new Response("{}", { status: 503 }), { itineraries: [fare("a", 31000, [taagOut, taagBack])] });
    expect(await ignavFlights.search(contextFor(check(), paid), slices())).toHaveLength(1);
    expect(await ignavUsed()).toBe(1);
  });
});

describe("links", () => {
  const link = (url: string, more = {}) => ({ provider_name: "Taag", provider_type: "airline", url, ...more });
  const option = async (cabins?: Array<Slice["cabin"]>) => {
    const [flight] = await ignavFlights.search(contextFor(check(), paid), slices(cabins));
    return { key: "balanced", flight, lines: [{ category: "flights", label: "", amount: 1, url: "google" }] } as unknown as PlanOption;
  };

  it("uses the airline's link, one request for the same flight in two options", async () => {
    answer({ itineraries: [fare("a", 31000, [taagOut, taagBack])] });
    const o = await option();
    expect(flightLinks(check(), o.flight)[0].url).toContain("google.com");
    answer({ booking_options: [{ leg_indexes: [0, 1], links: [link("https://taag.example/list"), link("https://taag.example/exact", { specificity: "exact_flight" })] }] });
    const [p, q] = await withTickets(check(), [o, o]);
    expect(sent).toHaveBeenCalledTimes(2);
    expect(flightLinks(check(), p.flight)).toEqual([{ url: "https://taag.example/exact", seller: "Taag", legs: p.flight.legs }]);
    expect(p.lines[0].url).toBe("https://taag.example/exact");
    expect(q.flight.tickets).toEqual(p.flight.tickets);
  });

  it("keeps the Google search when Ignav has no link", async () => {
    answer({ itineraries: [fare("a", 31000, [taagOut, taagBack])] });
    const o = await option();
    answer(new Response('{"error":{"code":"itinerary_not_found"}}', { status: 404 }));
    expect(await withTickets(check(), [o])).toEqual([o]);
  });

  it("matches separate tickets to their own flights", async () => {
    answer({ itineraries: [fare("out", 40000, [taagOut])] }, { itineraries: [fare("back", 9000, [taagBack])] });
    const o = await option(["business", "economy"]);
    sent.mockImplementation(async (_u, init) => Response.json({ booking_options: [{ leg_indexes: [0], links: [link(`https://taag.example/${JSON.parse(init.body).ignav_id}`)] }] }));
    const [p] = await withTickets(check(), [o]);
    expect(p.flight.tickets!.map((t) => [t.legs, t.url])).toEqual([[[0], "https://taag.example/out"], [[1], "https://taag.example/back"]]);
  });

  it("refuses agents, unsafe addresses and links that leave a flight out", () => {
    const one = (leg_indexes: number[], l: ReturnType<typeof link>) => ticketsFrom([{ booking_options: [{ leg_indexes, links: [l] }] }], 2);
    expect(one([0, 1], link("https://a.example"))).toHaveLength(1);
    expect(one([0], link("https://a.example"))).toBeNull();
    expect(one([0, 1], link("javascript:alert(1)"))).toBeNull();
    expect(one([0, 1], link("https://a.example", { provider_type: "third_party" }))).toBeNull();
  });
});

describe("recheck", () => {
  it("finds the same flights again, or says they are gone", async () => {
    answer({ itineraries: [fare("a", 31000, [taagOut, taagBack], { bags: { checked: 1 } })] });
    const [was] = await ignavFlights.search(contextFor(check(), paid), slices());
    answer({ itineraries: [fare("x", 100, [taagBack, taagBack]), fare("y", 32500, [taagOut, taagBack], { bags: { checked: 1 } })] });
    expect(await repriceIgnav(contextFor(check(), paid), was)).toBe(32500);
    expect(body(1).airlines_include).toEqual(["DT"]);
    answer({ itineraries: [] });
    expect(await repriceIgnav(contextFor(check(), paid), was)).toBeNull();
  });
});
