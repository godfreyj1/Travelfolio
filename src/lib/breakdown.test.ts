import { describe, expect, it } from "vitest";
import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { itemsOf } from "./breakdown";
import { fmt } from "./currency";
import { defaultDetails } from "./pipeline";
import { flightLinks } from "./providers/flight-links";
import { googleFlightsLink } from "./providers/google-flights";
import { CHECKED_TRAINS, hopMinutes, hopUrl } from "./providers/hop-links";
import { solve } from "./solver";
import { normalizeCheck } from "./trip";
import type { BudgetCheckInput, FlightOption, HopOption, PlanLine, PlanOption } from "./types";
import { findPlace } from "./world";

/** The trip behind booking TRV-DZYPC6, with a cap that also fits our estimates. */
const japan: BudgetCheckInput = normalizeCheck({
  origin: "LIS", destination: "TYO", tripType: "multi", stops: [{ code: "TYO", nights: 9 }, { code: "KYO", nights: 6 }, { code: "OSA", nights: 5 }], flightPattern: "open_jaw",
  extras: { insurance: true, dailySpend: true, seats: true }, departDate: "2027-08-17", days: 21, flexDays: 0, cabin: "economy", adults: 2, childAges: [], rooms: 1,
  budget: 12000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: ["cultural"], reason: "holiday",
});
const words = { t: translator("en"), say: sayer("en"), money: (n: number) => fmt(n, "EUR") };
const items = (check: BudgetCheckInput, o: PlanOption, c: PlanLine["category"]) => itemsOf(check, o, o.lines.find((l) => l.category === c)!, words);
const plans = async (check: BudgetCheckInput, ground: "public" | "private_transfer" | "self" = "public") => (await solve(check, { ...defaultDetails(check), ground: [ground] }, "full", true)).options;

describe("the breakdown of each amount", () => {
  it("lists every hotel, journey, transfer and extra, and adds up", async () => {
    const [o] = await plans(japan);
    expect(items(japan, o, "lodging")!.map((i) => i.label.split(":")[0])).toEqual(["Tokyo", "Kyoto", "Osaka"]);
    expect(items(japan, o, "intercity")!.map((i) => i.label)).toEqual(["Train Tokyo → Kyoto", "Train Kyoto → Osaka"]);
    expect(items(japan, o, "transport")!.map((i) => i.label)).toEqual(["Airport to hotel, Tokyo", "Hotel to airport, Osaka", "Local transport, Tokyo", "Local transport, Kyoto", "Local transport, Osaka"]);
    expect(items(japan, o, "extras")!.map((i) => i.label)).toEqual(["Travel insurance", "Meals and spending money, Tokyo", "Meals and spending money, Kyoto", "Meals and spending money, Osaka", "Seat selection"]);
    for (const c of ["lodging", "intercity", "transport"] as const) for (const i of items(japan, o, c)!) expect(i.link?.url).toMatch(/^https:/);
  });

  it("adds up for every pattern, currency and kind of transport", async () => {
    for (const flightPattern of ["return", "open_jaw", "multi_city"] as const) for (const currency of ["EUR", "ZAR", "AUD"] as const) for (const ground of ["public", "private_transfer", "self"] as const) {
      const check = { ...japan, flightPattern, currency, budget: 500000, childAges: [6] };
      for (const o of await plans(check, ground)) for (const l of o.lines.filter((x) => !["flights", "buffer", "car"].includes(x.category) && x.amount)) {
        const list = itemsOf(check, o, l, words);
        expect(list, `${flightPattern} ${currency} ${ground} ${l.category}`).toBeTruthy();
        expect(list!.reduce((s, i) => s + i.amount!, 0)).toBeCloseTo(l.amount, 5);
      }
    }
  });

  it("works for orders stored before the parts were, and leaves lines edited by staff alone", async () => {
    const [o] = await plans(japan);
    const old = { ...o, lines: o.lines.map((l) => ({ ...l, parts: undefined })) };
    for (const c of ["transport", "extras"] as const) {
      expect(items(japan, old, c)).toEqual(items(japan, o, c));
      expect(itemsOf(japan, o, { ...o.lines.find((l) => l.category === c)!, edited: true }, words)).toBeUndefined();
      expect(itemsOf(japan, old, { ...old.lines.find((l) => l.category === c)!, amount: 1 }, words)).toBeUndefined();
    }
  });
});

describe("flight links", () => {
  const leg = (from: string, to: string, date: string, no: string, a: string, b: string, cabin = "economy") => ({
    from, to, cabin, summary: "", times: { date, depart: "10:00", arrive: "12:00", arriveDayOffset: 0, stops: 0 },
    flights: [{ airline: "British Airways", airlineCode: "BA", flightNumber: `BA ${no}`, from: a, to: b, departAt: `${date}T10:00`, arriveAt: `${date}T12:00` }],
  });
  const flight = (source: string, cabinBack = "economy") => ({ source, legs: [leg("LIS", "TYO", "2027-08-17", "501", "LIS", "NRT"), leg("OSA", "LIS", "2027-09-06", "20", "KIX", "LIS", cabinBack)] }) as unknown as FlightOption;
  const read = (url: string) => Buffer.from(new URL(url).searchParams.get("tfs")!, "base64url").toString("latin1");

  it("open one search for the whole ticket, with the real airports", () => {
    const [link, ...more] = flightLinks(japan, flight("duffel"));
    expect(more).toEqual([]);
    expect(link.url).toContain("/travel/flights/search?tfs=");
    for (const x of ["LIS", "NRT", "KIX", "2027-08-17", "2027-09-06"]) expect(read(link.url)).toContain(x);
    expect(read(link.url)).not.toContain("TYO");
  });
  it("match the address that was checked in Google Flights", () => {
    expect(googleFlightsLink([{ from: "LIS", to: "LHR", date: "2027-03-10" }], "economy", 2, [])).toBe("https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI3LTAzLTEwagcIARIDTElTcgcIARIDTEhSQAFAAUgBcAGYAQI");
  });
  it("give separate tickets a link each", () => {
    expect(flightLinks(japan, flight("duffel", "business")).map((l) => l.legs.length)).toEqual([1, 1]);
  });
  it("search each leg when only the cities are known, because Google can't fill several cities from text", async () => {
    const [o] = await plans(japan);
    const urls = flightLinks(japan, o.flight).map((l) => decodeURIComponent(l.url));
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain("One way flights from LIS to TYO on 2027-08-17");
    expect(urls.join()).not.toContain("Multi-city");
  });
});

describe("links between cities", () => {
  const hop = (from: string, to: string, mode: HopOption["mode"]) => ({ from, to, mode, date: "2027-05-30" });
  it("open the trains-only page for a train, naming the country", () => {
    expect(hopUrl(hop("LIS", "OPO", "rail"), 2)).toBe("https://www.rome2rio.com/Train/Lisbon-Portugal/Porto-Portugal");
    expect(hopUrl(hop("OPO", "FAO", "rail"), 2)).toBe("https://www.rome2rio.com/Train/Porto-Portugal/Faro-Portugal");
  });
  it("search for the planned way of travelling where no page was checked", () => {
    const q = (h: ReturnType<typeof hop>) => new URL(hopUrl(h, 2)).searchParams.get("q");
    expect(q(hop("STO", "GOT", "rail"))).toBe("train tickets from Stockholm, Sweden to Gothenburg, Sweden on 30 May 2027");
    expect(q(hop("CPT", "DUR", "coach"))).toContain("bus tickets from Cape Town, South Africa");
    expect(q(hop("ATH", "JTR", "ferry"))).toContain("ferry tickets from Athens, Greece");
  });
  it("use the real train time, also on older orders", () => {
    expect(hopMinutes({ ...hop("FAO", "OPO", "rail"), minutes: 233 })).toBe(354);
    expect(hopMinutes({ ...hop("STO", "GOT", "rail"), minutes: 258 })).toBe(258);
  });
  it("only list routes between places we know", () => {
    for (const p of CHECKED_TRAINS) for (const code of p.split(" ")) expect(findPlace(code), code).toBeTruthy();
  });
});
