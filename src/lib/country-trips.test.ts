import { describe, expect, it, vi } from "vitest";
import { countryTrips } from "./country-trips";
import { suggestStops } from "./places";
import { budgetCheck, solve } from "./solver";
import { normalizeCheck, tripTitle } from "./trip";
import type { BudgetCheckInput, Currency } from "./types";
import { parseCheck } from "./validate";
import { findPlace, searchStarts } from "./world";

// The dates below are fixed, and the form refuses days that have passed.
vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T12:00:00Z") });

const list = countryTrips("en");
const cities = (code: string) => list.find((c) => c.code === code)!.cities;
const base: BudgetCheckInput = {
  origin: "JNB", destination: "TYO", tripType: "country", stops: [], flightPattern: "open_jaw", extras: { insurance: false, dailySpend: false, seats: false },
  departDate: "2027-04-12", days: 8, flexDays: 0, cabin: "economy", adults: 1, childAges: [], rooms: 1, budget: 100000, currency: "ZAR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday",
};

describe("trips to a whole country", () => {
  it("offers every country in the visitor's language, A to Z", () => {
    expect(list.length).toBeGreaterThan(230);
    for (const c of ["PE", "AU", "CA", "KE", "IN", "NZ", "VA", "TV", "US", "NA", "AR"]) expect(list.map((x) => x.code)).toContain(c);
    expect(list[0].name).toBe("Afghanistan");
    for (const lang of ["pt", "br"] as const) {
      const names = countryTrips(lang).map((c) => c.name);
      expect(names).toEqual(expect.arrayContaining(["Peru", "África do Sul", "Nova Zelândia"]));
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt")));
    }
    expect(countryTrips("pt").find((c) => c.code === "JP")!.cities.map((c) => c.name)).toEqual(["Tóquio", "Quioto", "Osaka"]);
  });
  it("suggests a route to every country from every city a trip can start in", () => {
    const starts = ["PT", "ZA", "AU", "BR"].flatMap((c) => searchStarts("", "en", c));
    const broken: string[] = [];
    for (const { code } of starts) for (const c of list) for (const days of [4, 8, 14]) {
      const stops = suggestStops(c.cities, days, code);
      try {
        const check = normalizeCheck({ ...base, origin: code, country: c.code, days, stops });
        if (check.days !== days || check.stops.some((s) => findPlace(s.code)!.country !== c.code)) throw new Error("wrong trip");
      } catch (e) { broken.push(`${code} ${c.code} ${days}: ${(e as Error).message}`); }
    }
    expect(broken).toEqual([]);
  });
  it("flies home from the same country, unless it has no airport of its own nearby", () => {
    const abroad = list.filter((c) => [4, 8, 14].some((days) => findPlace(cities(c.code).find((x) => x.code === suggestStops(c.cities, days).at(-1)!.code)!.airport)!.country !== c.code)).map((c) => c.code);
    expect(abroad.sort()).toEqual(["AD", "AX", "LI", "MC", "PS", "SM", "UA", "VA"]);
  });
  it("plans Peru from Johannesburg and from Canberra", async () => {
    for (const [origin, currency, budget] of [["JNB", "ZAR", 90000], ["CBR", "AUD", 9000]] as Array<[string, Currency, number]>) {
      // As the form sends it, and with the cities left to the server.
      const sent = parseCheck({ ...base, origin, currency, budget, country: "PE", stops: suggestStops(cities("PE"), 8, origin) });
      if ("error" in sent) throw new Error(sent.error);
      expect(normalizeCheck({ ...base, origin, country: "PE" }).stops).toEqual(sent.check.stops);
      expect(tripTitle(sent.check)).toBe(`${origin === "JNB" ? "Johannesburg" : "Canberra"} → Lima, Cusco`);
      const answer = await budgetCheck(sent.check);
      expect(answer.cheapestPossible).toBeGreaterThan(0);
      expect((await solve(sent.check, undefined, "full", true)).options[0].hops.map((h) => h.mode)).toEqual(["flight"]);
    }
  });
  it("gives the longest stay to the main sight, and skips stops with an awkward flight home on short trips", () => {
    expect(suggestStops(cities("PE"), 8)).toEqual([{ code: "LIM", nights: 2 }, { code: "CUZ", nights: 5 }]);
    expect(suggestStops(cities("IN"), 8).map((s) => findPlace(s.code)!.city)).toEqual(["Delhi", "Jaipur"]);
    expect(suggestStops(cities("IN"), 12).map((s) => findPlace(s.code)!.city)).toEqual(["Delhi", "Agra", "Jaipur"]);
  });
  it("prices a trip to every country", async () => {
    const none: string[] = [];
    for (const c of list) if (!((await budgetCheck(normalizeCheck({ ...base, country: c.code }))).cheapestPossible > 0)) none.push(c.code);
    expect(none).toEqual([]);
  });
});
