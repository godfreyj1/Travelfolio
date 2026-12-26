import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { translator } from "@/i18n";
import { PT_FORMS } from "@/i18n/pt-forms";
import { PT_PAGES } from "@/i18n/pt-pages";
import { PT_SIGHTS } from "@/i18n/pt-sights";
import { sayer } from "@/i18n/stored";
import { draftItinerary } from "./ai";
import { CALL_TIMES } from "./calls";
import { fmt } from "./currency";
import { barePath, href } from "./i18n";
import { freeInsights, fullInsights } from "./insights";
import { CAR_CLASS_LABEL, HOLIDAY_TYPES, REASONS } from "./labels";
import { preferPortuguese, routeFor } from "./language-choice";
import { defaultDetails } from "./pipeline";
import { COUNTRY_TRIPS, countryInfo, PLACES } from "./places";
import { budgetCheck, CABIN_LABEL, solve } from "./solver";
import { legSummary } from "./timefmt";
import { normalizeCheck, patternLabel, routeLine, tripTitle } from "./trip";
import { NEEDS, verifyBlueprint } from "./verify";
import type { BudgetCheckInput } from "./types";

const PT = { ...PT_FORMS, ...PT_PAGES };
const t = translator("pt");
const say = sayer("pt");

describe("which language a visitor gets", () => {
  const visitor = { userAgent: "Mozilla/5.0 Chrome/130", referer: null, host: "travelfolio.com", fetchDest: "document", country: () => "ZA" as string | undefined };
  it("sends a first visit from Portugal or Brazil to Portuguese and everyone else to English", () => {
    for (const c of ["PT", "BR"]) expect(preferPortuguese({ ...visitor, country: () => c })).toBe(true);
    for (const c of ["ZA", "GB", "AU", "US", undefined]) expect(preferPortuguese({ ...visitor, country: () => c })).toBe(false);
  });
  it("puts the visitor's own choice above the location", () => {
    expect(preferPortuguese({ ...visitor, choice: "en", country: () => "PT" })).toBe(false);
    expect(preferPortuguese({ ...visitor, choice: "pt" })).toBe(true);
  });
  it("never moves search engines, or people following a link on our own pages", () => {
    expect(preferPortuguese({ ...visitor, country: () => "PT", userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })).toBe(false);
    expect(preferPortuguese({ ...visitor, country: () => "PT", referer: "https://travelfolio.com/pt" })).toBe(false);
    expect(preferPortuguese({ ...visitor, country: () => "PT", referer: "https://www.google.pt/" })).toBe(true);
  });
  it("gives each page one address per language", () => {
    const yes = () => true, no = () => false;
    expect(routeFor("/", no)).toEqual({ kind: "rewrite", path: "/en" });
    expect(routeFor("/sample", yes)).toEqual({ kind: "redirect", path: "/pt/sample", permanent: false });
    expect(routeFor("/pt/sample", no)).toEqual({ kind: "next" });
    expect(routeFor("/en/sample", yes)).toEqual({ kind: "redirect", path: "/sample", permanent: true });
    expect(routeFor("/order/abc", yes)).toEqual({ kind: "rewrite", path: "/en/order/abc" });
    expect(routeFor("/order/abc/return", yes)).toEqual({ kind: "next" });
    expect([href("pt", "/"), href("pt", "/#check"), href("pt", "/terms"), href("en", "/terms")]).toEqual(["/pt", "/pt#check", "/pt/terms", "/terms"]);
    expect([barePath("/pt"), barePath("/en/terms"), barePath("/ptolemy")]).toEqual(["/", "/terms", "/ptolemy"]);
  });
});

describe("Portuguese texts", () => {
  it("cover every text written as t(\"...\") in the code", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
    const missing = files.flatMap((f) => [...readFileSync(path.join("src", f), "utf8").matchAll(/(?<![\w.])t\(((?:[^()"`]|"(?:[^"\\]|\\.)*")*)/g)]
      .flatMap((m) => [...m[1].split(", {")[0].matchAll(/([!=]==? |\?\? )?"(?:[^"\\]|\\.)*"/g)].filter((q) => !q[1]).map((q) => JSON.parse(q[0]) as string))
      .filter((k) => !Object.hasOwn(PT, k)).map((k) => `${f}: ${k}`));
    expect(missing).toEqual([]);
  });
  it("cover the lists of choices, places and checks", () => {
    const keys = [...HOLIDAY_TYPES, ...REASONS].map(([, l]) => l).concat(Object.values(CABIN_LABEL), Object.values(CAR_CLASS_LABEL), Object.values(CALL_TIMES), Object.keys(NEEDS),
      PLACES.map((p) => p.city), PLACES.map((p) => countryInfo(p.country)!.name), COUNTRY_TRIPS.map((c) => countryInfo(c)!.name));
    expect(keys.filter((k) => !Object.hasOwn(PT, k))).toEqual([]);
    expect(PLACES.flatMap((p) => p.sights.flatMap((s) => [s.title, s.leadTime ?? s.title])).filter((k) => !Object.hasOwn(PT_SIGHTS, k))).toEqual([]);
  });
  it("are looked up with say() for texts kept on an order, which t() doesn't know", () => {
    const view = readFileSync("src/components/BlueprintView.tsx", "utf8");
    expect(view).not.toMatch(/(?<!\w)t\(a\.(title|leadTimeWarning)/);
    expect(say("Sunset slots sell out")).toBe("Os horários do pôr do sol esgotam");
  });
  it("keep every {value} of the English text", () => {
    const names = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    expect(Object.entries(PT).filter(([en, pt]) => names(en) !== names(pt)).map(([en]) => en)).toEqual([]);
  });
  it("leave texts typed by staff as they are", () => {
    expect(say("Ask for the quiet side: room 12, please")).toBe("Ask for the quiet side: room 12, please");
    expect(sayer("en")("Peak season in Japan")).toBe("Peak season in Japan");
  });
  it("use the right preposition and money format", () => {
    expect(say("Peak season in Japan")).toBe("Época alta no Japão");
    expect(say("Peak season in Portugal")).toBe("Época alta em Portugal");
    expect(say("3-star hotel in Cape Town")).toBe("Hotel de 3 estrelas na Cidade do Cabo");
    expect(say("Leaving on a Tuesday could be cheaper")).toBe("Partir na terça-feira pode ficar mais barato");
    expect(say("Economy (e.g. VW Polo), manual: Tokyo airport 2027-02-20 12:00 → Rome city centre 2027-02-27 10:00"))
      .toBe("Económico (p. ex., VW Polo), manual: aeroporto de Tóquio 2027-02-20 12:00 → centro de Roma 2027-02-27 10:00");
    expect(fmt(3200, "EUR", "pt").replace(/\s/g, " ")).toBe("3200 €");
  });
});

const base: BudgetCheckInput = {
  origin: "LIS", destination: "TYO", tripType: "single", stops: [], flightPattern: "open_jaw", extras: { insurance: true, dailySpend: true, seats: true },
  departDate: "2027-04-12", days: 9, flexDays: 3, cabin: "economy", adults: 2, childAges: [6], rooms: 1, budget: 60000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday",
};
const car = (city: string, back: string, automatic: boolean): BudgetCheckInput["carHire"] => ({
  pickupCity: city, pickupAt: "airport", pickupDate: "2027-04-13", pickupTime: "12:00", dropoffCity: back, dropoffAt: "city", dropoffDate: "2027-04-15", dropoffTime: "10:00",
  carClass: "economy", transmission: automatic ? "automatic" : "manual", driverAge: 22, extras: { childSeats: 1, gps: true, additionalDriver: true, fullCover: true },
});

describe("a whole trip in Portuguese", () => {
  // Words that only appear when a text, or part of one, was left in English.
  const ENGLISH = /(?<!\p{L})(the|and|of|to|from|with|your|you|in|on|at|days?|nights?|ahead|airport|centre|stops?|flights?|train|trip|tour|book|price|fee|return|estimate|around|museum|type|types)(?!\p{L})/iu;
  const trips: BudgetCheckInput[] = [
    ...PLACES.filter((p) => p.code !== "LIS").map((p, i) => ({ ...base, destination: p.code, days: 4 + (i % 6), departDate: `2027-${String((i % 12) + 1).padStart(2, "0")}-1${i % 9}`, carHire: undefined })),
    ...COUNTRY_TRIPS.map((country, i) => ({ ...base, tripType: "country" as const, country, days: 12, flightPattern: (["return", "open_jaw", "multi_city"] as const)[i % 3], returnCabin: "premium_economy" as const })),
    ...["direct", "flexible"].map((routing) => ({ ...base, destination: "ROM", routing: routing as "direct", carHire: car("ROM", "FLR", routing === "direct"), extras: { insurance: false, dailySpend: false, seats: false } })),
    { ...base, tripType: "multi", stops: [{ code: "MAD", nights: 3 }, { code: "NCE", nights: 3 }], carHire: car("MAD", "NCE", true) },
    ...["HIJ", "G1855612", "JTR", "XZACLARENS", "PTY"].map((destination) => ({ ...base, destination })),
    ...(["open_jaw", "multi_city"] as const).map((flightPattern) => ({ ...base, tripType: "multi" as const, flightPattern, stops: ["TYO", "KMQ", "G1855612", "HIJ"].map((code) => ({ code, nights: 2 })), carHire: car("KMQ", "HIJ", false) })),
    { ...base, tripType: "multi", stops: [{ code: "ATH", nights: 3 }, { code: "JTR", nights: 3 }, { code: "JNX", nights: 3 }] },
    { ...base, origin: "JNB", destination: "LON", currency: "ZAR", budget: 900000 },
    { ...base, budget: 300 }, { ...base, routing: "direct" },
  ];
  it("leaves no English behind in options, tips, checks, verdicts or the plan", async () => {
    const left = new Set<string>();
    const see = (s?: string) => { if (s && ENGLISH.test(say(s).replace(/check-in|Top of the Rock|Gardens by the Bay/gi, ""))) left.add(`${s} => ${say(s)}`); };
    for (const trip of trips) {
      const check = normalizeCheck({ ...trip });
      const details = { ...defaultDetails(check), nationality: "Portugal" };
      const quick = await budgetCheck(check);
      see(quick.message);
      const r = await solve(check, details, "full", true);
      const options = r.options.length ? r.options : r.cheapest ? [r.cheapest] : [];
      if (!options.length) continue;
      const draft = await draftItinerary(check, details, options[0]);
      [...freeInsights(check, 800), ...fullInsights(check, options[0])].forEach((i) => { see(i.title); see(i.text); });
      verifyBlueprint(check, details, options, true).forEach((c) => see(c.note));
      Object.values(draft.entry).forEach(see);
      for (const d of draft.days) [d.title, d.morning, d.afternoon, d.evening, ...d.advanceBooking].forEach(see);
      for (const o of options) {
        [o.title, o.flight.carrier, o.transfer.label, o.car?.label, o.car?.breakdown, ...o.lines.map((l) => l.detail), ...o.hotels.flatMap((h) => [h.name, h.area, h.proximity]), ...o.hops.map((h) => h.label), ...o.flight.legs.map((l) => l.summary)].forEach(see);
        for (const l of o.flight.legs) expect(legSummary(l.times, true, "pt", t)).not.toMatch(ENGLISH);
      }
      expect(`${tripTitle(check, t)} ${routeLine(check, t)} ${patternLabel(check, t)}`).not.toMatch(ENGLISH);
    }
    expect([...left]).toEqual([]);
  });
});
