import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LEGAL } from "@/content/legal";
import { cancelledMail, choiceMail, confirmationMail, copyMail, reminderMail } from "@/content/emails";
import { translator } from "@/i18n";
import { BR_FORMS } from "@/i18n/br-forms";
import { BR_PAGES } from "@/i18n/br-pages";
import { BR_SIGHTS } from "@/i18n/br-sights";
import { BR_STORED } from "@/i18n/br-stored";
import { PT_FORMS } from "@/i18n/pt-forms";
import { PT_PAGES } from "@/i18n/pt-pages";
import { PT_SIGHTS } from "@/i18n/pt-sights";
import { PT_STORED } from "@/i18n/pt-stored";
import { sayer } from "@/i18n/stored";
import { draftItinerary } from "./ai";
import { CALL_TIMES } from "./calls";
import { fmt } from "./currency";
import { termsLabel } from "./dates";
import { barePath, href } from "./i18n";
import { freeInsights, fullInsights } from "./insights";
import { CABIN_LABEL, CAR_CLASS_LABEL, HOLIDAY_TYPES, REASONS } from "./labels";
import { preferredLang, routeFor } from "./language-choice";
import { defaultDetails } from "./pipeline";
import { countryInfo, PLACES } from "./places";
import { budgetCheck, solve } from "./solver";
import { legSummary } from "./timefmt";
import { normalizeCheck, patternLabel, routeLine, tripTitle } from "./trip";
import { NEEDS, verifyBlueprint } from "./verify";
import { placeChoice, searchPlaces } from "./world";
import type { BudgetCheckInput } from "./types";

const BR = { ...BR_FORMS, ...BR_PAGES, ...BR_SIGHTS, ...BR_STORED };
const PT = { ...PT_FORMS, ...PT_PAGES };
const say = sayer("pt");

describe("which language a visitor gets", () => {
  const visitor = { userAgent: "Mozilla/5.0 Chrome/130", referer: null, host: "travelfolio.com", fetchDest: "document", country: () => "ZA" as string | undefined };
  it("sends a first visit from Portugal or Brazil to that country's Portuguese and everyone else to English", () => {
    expect([preferredLang({ ...visitor, country: () => "PT" }), preferredLang({ ...visitor, country: () => "BR" })]).toEqual(["pt", "br"]);
    for (const c of ["ZA", "GB", "AU", "US", undefined]) expect(preferredLang({ ...visitor, country: () => c })).toBe("en");
  });
  it("puts the visitor's own choice above the location", () => {
    expect(preferredLang({ ...visitor, choice: "en", country: () => "PT" })).toBe("en");
    expect(preferredLang({ ...visitor, choice: "pt" })).toBe("pt");
    expect(preferredLang({ ...visitor, choice: "br", country: () => "PT" })).toBe("br");
    expect(preferredLang({ ...visitor, choice: "xx" })).toBe("en");
  });
  it("never moves search engines, or people following a link on our own pages", () => {
    expect(preferredLang({ ...visitor, country: () => "PT", userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })).toBe("en");
    expect(preferredLang({ ...visitor, country: () => "PT", referer: "https://travelfolio.com/pt" })).toBe("en");
    expect(preferredLang({ ...visitor, country: () => "PT", referer: "https://www.google.pt/" })).toBe("pt");
  });
  it("gives each page one address per language", () => {
    const yes = () => "pt" as const, no = () => "en" as const, br = () => "br" as const;
    expect(routeFor("/", no)).toEqual({ kind: "rewrite", path: "/en" });
    expect(routeFor("/sample", yes)).toEqual({ kind: "redirect", path: "/pt/sample", permanent: false });
    expect([routeFor("/sample", br), routeFor("/", br)]).toEqual([{ kind: "redirect", path: "/br/sample", permanent: false }, { kind: "redirect", path: "/br", permanent: false }]);
    expect(routeFor("/br/sample", yes)).toEqual({ kind: "next" });
    expect(routeFor("/pt/sample", no)).toEqual({ kind: "next" });
    expect(routeFor("/en/sample", yes)).toEqual({ kind: "redirect", path: "/sample", permanent: true });
    expect(routeFor("/order/abc", yes)).toEqual({ kind: "rewrite", path: "/en/order/abc" });
    expect(routeFor("/order/abc/return", yes)).toEqual({ kind: "next" });
    expect([href("pt", "/"), href("pt", "/#check"), href("pt", "/terms"), href("en", "/terms")]).toEqual(["/pt", "/pt#check", "/pt/terms", "/terms"]);
    expect([barePath("/pt"), barePath("/en/terms"), barePath("/br/terms"), barePath("/brasil"), barePath("/ptolemy")]).toEqual(["/", "/terms", "/terms", "/brasil", "/ptolemy"]);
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
      PLACES.map((p) => p.city), PLACES.map((p) => countryInfo(p.country)!.name));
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
    expect(sayer("en")("leaving on Tuesday 2027-04-13 is often cheaper than Monday 2027-04-12.")).toBe("leaving on Tuesday 13/04/2027 is often cheaper than Monday 12/04/2027.");
    expect([termsLabel("2026-12-26"), termsLabel("2026-12-26.4")]).toEqual(["26/12/2026", "26/12/2026 (v4)"]);
  });
  it("use the right preposition and money format", () => {
    expect(say("Peak season in Japan")).toBe("Época alta no Japão");
    expect(say("Peak season in Portugal")).toBe("Época alta em Portugal");
    expect(say("3-star hotel in Cape Town")).toBe("Hotel de 3 estrelas na Cidade do Cabo");
    expect(say("Leaving on a Tuesday could be cheaper")).toBe("Partir na terça-feira pode ficar mais barato");
    expect(say("Economy (e.g. VW Polo), manual: Tokyo airport 2027-02-20 12:00 → Rome city centre 2027-02-27 10:00"))
      .toBe("Económico (p. ex., VW Polo), manual: aeroporto de Tóquio 20/02/2027 12:00 → centro de Roma 27/02/2027 10:00");
    expect(fmt(3200, "EUR", "pt").replace(/\s/g, " ")).toBe("3200 €");
  });
});

describe("the product name in Portuguese", () => {
  it("is Plano de viagem, never Blueprint", () => {
    const p = { name: "Ana", tier: "blueprint" as const, trip: "x", price: "1", bookingRef: "TRV-1", orderedAt: "1", orderPath: "/order/1", startNow: true, product: "x", cancelledAt: "2", refund: "3" };
    const seen = (["pt", "br"] as const).map((l) => [LEGAL[l], confirmationMail(l, p), copyMail(l, p), choiceMail(l, p), cancelledMail(l, p), reminderMail(l, { ...p, keptUntil: "x", stopPath: "/x" })]);
    expect(JSON.stringify([PT, PT_SIGHTS, PT_STORED, BR].map((x) => Object.values(x)))).not.toMatch(/blueprint/i);
    expect(JSON.stringify(seen)).not.toMatch(/blueprint/i);
    expect([translator("pt")("Trip Blueprint"), translator("br")("Trip Blueprint")]).toEqual(["Plano de viagem", "Plano de viagem"]);
  });
});

describe("Brazilian texts", () => {
  // Words only used in Portugal, or that mean something else in Brazil. A text missing from the br- files shows up here too.
  const EUROPEAN = /(?<!\p{L})(comboios?|autocarros?|telemóvel|morada|alojamento|aluguer|portagens|equipa|registo|registad[oa]s?|ficheiros?|encontrámos|verificámos|adaptámos|planea\p{L}+|comprovativo|contact\p{L}+|partilh\p{L}+|palavras?-passe|percentagem|connosco|consigo|deslocaç\p{L}+|bilhetes?|miradouros?|estância|condução|desporto|metro|portão|livre resolução|email|noutr[oa]|num|numa|utilizador\p{L}*|\p{L}*(ómic|ónic|énic|ónia|ónio)\p{L}*|a (criar|enviar|preparar|procurar|verificar|tentar|mostrar|funcionar|demorar|comprar)|Amesterdão|Banguecoque|Nova Iorque|Madrid|Moscovo)(?!\p{L})/iu;
  const words = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(words) : []);
  it("have no European wording, and use every {value}", () => {
    const names = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort().join();
    const all = { ...PT, ...PT_SIGHTS, ...PT_STORED, ...BR };
    expect(Object.values(all).filter((s) => EUROPEAN.test(s.replace(/\{[^}]*\}/g, "")))).toEqual([]);
    expect(Object.entries(all).filter(([en, br]) => names(en) !== names(br)).map(([en]) => en)).toEqual([]);
    expect(Object.keys(BR).filter((k) => !Object.hasOwn({ ...PT, ...PT_SIGHTS, ...PT_STORED }, k))).toEqual([]);
  });
  it("cover the legal pages and emails, with the same sections and links as English", () => {
    const p = { name: "Ana", tier: "blueprint" as const, trip: "x", price: "R$ 149", bookingRef: "TRV-1", orderedAt: "1", orderPath: "/order/1", startNow: true, product: "x", cancelledAt: "2", refund: "3" };
    const mails = [confirmationMail("br", p), copyMail("br", p), choiceMail("br", p), cancelledMail("br", p), reminderMail("br", { ...p, keptUntil: "x", stopPath: "/x" })];
    const official = /Conservatória do Registo Comercial/g; // the office's own name
    expect([...words(LEGAL.br), ...words(mails)].map((s) => s.replace(official, "")).filter((s) => EUROPEAN.test(s))).toEqual([]);
    const links = (x: unknown) => words(x).join(" ").match(/\]\([^)]+\)/g)!.sort();
    const shape = (l: typeof LEGAL.br) => Object.values(l.pages).map((d) => [d.intro.length, d.sections.map((s) => [s.id, s.body.map((b) => (typeof b === "string" ? 0 : "list" in b ? b.list.length : b.rows.length))])]);
    for (const l of ["en", "pt"] as const) {
      expect(shape(LEGAL.br)).toEqual(shape(LEGAL[l]));
      expect(links(LEGAL.br)).toEqual(links(LEGAL[l]));
    }
  });
  it("use Brazilian names, articles and money", () => {
    const say = sayer("br");
    expect(say("Peak season in Japan")).toBe("Alta temporada no Japão");
    expect(say("3-star hotel in Dubai")).toBe("Hotel de 3 estrelas em Dubai");
    expect(say("Train Amsterdam → Moscow")).toBe("Trem Amsterdã → Moscou");
    expect(say("Currency: Yen (JPY). Plugs: Types A and B (100V). Tipping: Not expected; can cause confusion.")).toBe("A moeda local é o iene (JPY). As tomadas são dos tipos A e B (100 V). Gorjetas: não é costume, e isso pode até causar confusão.");
    expect(say("Currency: Pound (GBP). Plugs: Type G.")).toBe("A moeda local é a libra (GBP). As tomadas são do tipo G.");
    expect(say("Best-value months are usually Jan, Feb, Jun.")).toBe("Os meses mais econômicos costumam ser janeiro, fevereiro e junho.");
    expect(say("Within your ±1-day flexibility, leaving on Tuesday 2027-04-13 is often cheaper than Monday 2027-04-12."))
      .toBe("Considerando sua flexibilidade de 1 dia antes ou depois da data escolhida, embarcar na terça-feira, 13/04/2027, costuma sair mais barato do que na segunda-feira, 12/04/2027.");
    expect(fmt(3200, "EUR", "br").replace(/\s/g, " ")).toBe("€ 3.200");
    expect([placeChoice("AMS", "br")?.name, placeChoice("AMS", "pt")?.name]).toEqual(["Amsterdã", "Amesterdão"]);
    expect(searchPlaces("moscou", "br")[0]?.name).toBe("Moscou");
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

describe.each(["pt", "br"] as const)("a whole trip in Portuguese (%s)", (lang) => {
  const t = translator(lang), say = sayer(lang);
  // Words that only appear when a text, or part of one, was left in English.
  const ENGLISH = /(?<!\p{L})(the|and|of|to|from|with|your|you|in|on|at|days?|nights?|ahead|airport|centre|stops?|flights?|train|trip|tour|book|price|fee|return|estimate|around|museum|type|types)(?!\p{L})/iu;
  const trips: BudgetCheckInput[] = [
    ...PLACES.filter((p) => p.code !== "LIS").map((p, i) => ({ ...base, destination: p.code, days: 4 + (i % 6), departDate: `2027-${String((i % 12) + 1).padStart(2, "0")}-1${i % 9}`, carHire: undefined })),
    ...["JP", "IT", "ES", "FR", "TH", "PT", "ZA", "BR", "PE"].map((country, i) => ({ ...base, tripType: "country" as const, country, days: 12, flightPattern: (["return", "open_jaw", "multi_city"] as const)[i % 3], returnCabin: "premium_economy" as const })),
    ...["direct", "flexible"].map((routing) => ({ ...base, destination: "ROM", routing: routing as "direct", carHire: car("ROM", "FLR", routing === "direct"), extras: { insurance: false, dailySpend: false, seats: false } })),
    { ...base, tripType: "multi", stops: [{ code: "MAD", nights: 3 }, { code: "NCE", nights: 3 }], carHire: car("MAD", "NCE", true) },
    ...["HIJ", "G1855612", "JTR", "XZACLARENS", "PTY"].map((destination) => ({ ...base, destination })),
    ...(["open_jaw", "multi_city"] as const).map((flightPattern) => ({ ...base, tripType: "multi" as const, flightPattern, stops: ["TYO", "KMQ", "G1855612", "HIJ"].map((code) => ({ code, nights: 2 })), carHire: car("KMQ", "HIJ", false) })),
    { ...base, tripType: "multi", stops: [{ code: "ATH", nights: 3 }, { code: "JTR", nights: 3 }, { code: "JNX", nights: 3 }] },
    { ...base, origin: "JNB", destination: "LON", currency: "ZAR", budget: 900000 },
    ...["LIS", "TYO", "RIO", "CPT"].map((city, i) => ({ ...base, origin: i ? "LIS" : "OPO", destination: city === "LIS" ? "ROM" : city, stayType: "home" as const, rooms: 1 + i, budget: [60000, 4500, 7000, 300][i], hotelStars: 2 + i, departDate: ["2027-07-10", "2027-04-02", "2027-12-20", "2027-01-05"][i] })),
    { ...base, tripType: "multi", stayType: "home", rooms: 3, stops: [{ code: "ROM", nights: 3 }, { code: "FLR", nights: 3 }] },
    { ...base, budget: 300 }, { ...base, routing: "direct" },
    ...["2027-04-02", "2027-11-10"].map((departDate) => ({ ...base, ownFlights: true, departDate, budget: 6000 })), { ...base, ownFlights: true, tripType: "multi", stayType: "home", flightPattern: "return", stops: [{ code: "ROM", nights: 3 }, { code: "FLR", nights: 3 }] },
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
        for (const l of o.flight.legs) expect(legSummary(l.times, true, lang, t)).not.toMatch(ENGLISH);
      }
      expect(`${tripTitle(check, t)} ${routeLine(check, t)} ${patternLabel(check, t)}`).not.toMatch(ENGLISH);
    }
    expect([...left]).toEqual([]);
  });
});
