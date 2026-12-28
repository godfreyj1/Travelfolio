import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { CHECKED_TRAINS } from "./providers/hop-links";
import { mainAttraction } from "./providers/mock";
import { PLACES } from "./places";
import { budgetCheck, solve } from "./solver";
import { hopsFor, itineraryFor, normalizeCheck, slicesFor, tripTitle } from "./trip";
import type { BudgetCheckInput } from "./types";
import { parseCheck } from "./validate";
import { findPlace, hasStation, placeChoice, searchPlaces } from "./world";

// The dates below are fixed, and the form refuses days that have passed.
vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T12:00:00Z") });

const names = (q: string, lang: "en" | "pt" = "en", near?: string) => searchPlaces(q, lang, near).map((p) => p.name);
const code = (q: string) => searchPlaces(q, "en")[0].code;
const base: BudgetCheckInput = {
  origin: "LIS", destination: "TYO", tripType: "multi", stops: [], flightPattern: "open_jaw", extras: { insurance: false, dailySpend: false, seats: false },
  departDate: "2027-04-12", days: 9, flexDays: 0, cabin: "economy", adults: 2, childAges: [], rooms: 1, budget: 20000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday",
};
const trip = (cities: string[], more: Partial<BudgetCheckInput> = {}) => normalizeCheck({ ...base, stops: cities.map((c) => ({ code: code(c), nights: 3 })), ...more });

describe("the worldwide city search", () => {
  it("lists the cities people visit in Japan, not only three", () => {
    const japan = names("Japan");
    for (const c of ["Tokyo", "Kyoto", "Osaka", "Hiroshima", "Nara", "Sapporo", "Fukuoka", "Kanazawa", "Nagasaki", "Hakone", "Takayama", "Nikko"]) expect(japan).toContain(c);
    expect(names("", "en", "JP")).toEqual(japan);
  });
  it("finds places in every inhabited country and the well-known one first", () => {
    for (const c of ["paris", "london", "victoria falls", "zanzibar", "ushuaia", "reykjavik", "luang prabang", "marrakech", "santorini", "bali", "kruger", "queenstown", "havana", "samarkand", "windhoek", "machu picchu"])
      expect(names(c)[0].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()).toMatch(c === "marrakech" ? "marrakesh" : c);
    expect(searchPlaces("paris", "en")[0].country).toBe("FR");
    for (const c of ["PT", "ZA", "IS", "BT", "FJ", "TD", "PY", "MN", "GL", "VA", "TV"]) expect(names("", "en", c).length, c).toBeGreaterThan(0);
  });
  it("works in Portuguese, without accents, with the start of a name, and with airport codes", () => {
    expect(names("toquio", "pt")[0]).toBe("Tóquio");
    expect(names("hirox", "pt")[0]).toBe("Hiroxima");
    expect(names("japão", "pt")).toContain("Quioto");
    expect(names("evora")[0]).toBe("Évora");
    expect(names("sao tom")[0]).toMatch(/^São Tomé/);
    expect(searchPlaces("NRT", "en").map((p) => p.code)).toContain("TYO");
    expect(searchPlaces("paris texas", "en")[0].where).toBe("Texas, United States");
    expect(names("nara japan")[0]).toBe("Nara");
    expect(names("zzzzqq")).toEqual([]);
  });
  it("keeps other towns of the same name out of the Portuguese names", () => {
    expect(searchPlaces("london", "pt").filter((p) => p.name === "Londres").map((p) => p.country)).toEqual(["GB"]);
  });
  it("only offers places the planner knows, each with an airport to fly to", () => {
    for (const cc of ["JP", "GR", "NA", "US", "ID", "IT"]) for (const p of searchPlaces("", "en", cc)) {
      const place = findPlace(p.code)!;
      expect(findPlace(place.airportCode ?? place.code)?.airportCode, p.name).toBeUndefined();
      expect(parseCheck({ ...base, tripType: "single", destination: p.code, stops: undefined }), p.name).toHaveProperty("check");
    }
    expect(PLACES.filter((p) => placeChoice(p.code, "en")?.name !== p.city)).toEqual([]);
  });
});

describe("trips to places from the worldwide list", () => {
  it("prices a Japanese route the old list couldn't hold", async () => {
    const check = trip(["Tokyo", "Kanazawa", "Nara", "Hiroshima"]);
    expect((await budgetCheck(check)).verdict).not.toBe("unrealistic");
    const plan = (await solve(check, undefined, "full", true)).options[0];
    expect(plan.hotels.map((h) => h.city)).toEqual(["Tokyo", "Kanazawa", "Nara", "Hiroshima"]);
    expect(plan.hops.map((h) => h.mode)).toEqual(["rail", "rail", "rail"]);
    expect(tripTitle(check, translator("pt"))).toBe("Lisboa → Tóquio, Kanazawa, Nara, Hiroxima");
  });
  it("never asks for a flight between cities that share an airport", () => {
    const check = trip(["Tokyo", "Kyoto", "Nara", "Osaka", "Sapporo"], { flightPattern: "multi_city" });
    const it = itineraryFor(check);
    expect(slicesFor(check, it, "economy", "economy").map((s) => `${s.from}-${s.to}`)).toEqual(["LIS-TYO", "TYO-OSA", "OSA-SPK", "SPK-LIS"]);
    expect(hopsFor(check, it).map((h) => findPlace(h.to)!.city)).toEqual(["Nara", "Osaka"]);
  });
  it("crosses the sea by ferry or plane, not by train", async () => {
    const modes = async (...c: string[]) => (await solve(trip(c), undefined, "full", true)).options[0].hops.map((h) => h.mode);
    expect(await modes("Athens", "Santorini", "Naxos")).toEqual(["flight", "ferry"]);
    expect(await modes("Barcelona", "Mallorca")).toEqual(["flight"]);
    expect(await modes("London", "Paris")).toEqual(["coach"]);
  });
  it("takes a coach to a town without a railway station, and prices it as one", async () => {
    const hops = async (...c: string[]) => (await solve(trip(c, { origin: "JNB" }), undefined, "full", true)).options[0].hops;
    const [there, back] = await hops("Porto", "Viseu", "Lisbon");
    expect([there.mode, back.mode]).toEqual(["coach", "coach"]);
    expect(there.label).toBe("Coach/transfer Porto → Viseu");
    const [train] = await hops("Porto", "Coimbra", "Lisbon");
    expect(train.mode).toBe("rail");
    for (const c of ["Bragança", "Vila Real", "Positano", "Shirakawa-go"]) expect(hasStation(findPlace(code(c))!), c).toBe(false);
    for (const c of ["Évora", "Sintra", "Bruges", "Siena", "Gyeongju", "Hallstatt"]) expect(hasStation(findPlace(code(c))!), c).toBe(true);
    for (const c of CHECKED_TRAINS.flatMap((p) => p.split(" "))) expect(hasStation(findPlace(c)!), c).toBe(true);
  });
  it("says so when the first city needs no flight", () => {
    expect(() => trip(["Sintra", "Rome"])).toThrow(/no flight to Sintra/);
    try { trip(["Sintra", "Rome"]); } catch (e) { expect(sayer("pt")((e as Error).message)).toBe("Não há voo entre o local de partida e Sintra, porque usam o mesmo aeroporto. Escolha outra primeira e última cidade."); }
    expect(normalizeCheck({ ...base, tripType: "country", country: "PT", days: 9 }).stops.map((s) => s.code)).toEqual(["OPO", "FAO"]);
  });
  it("doesn't claim direct long-haul flights to small airports", async () => {
    const plan = await solve(trip(["Matsumoto"], { tripType: "single", destination: code("Matsumoto"), routing: "direct" }), undefined, "full", true);
    expect(plan.options).toEqual([]);
  });
  it("describes a hotel's location without naming a sight we don't have", () => {
    expect(mainAttraction(findPlace(code("Nara"))!)).toBe("Nara centre");
  });
});
