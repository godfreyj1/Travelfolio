import { afterEach, expect, it, vi } from "vitest";
import { sayer } from "@/i18n/stored";
import { HOME_CURRENCY } from "./currency";
import { hubFor } from "./hubs";
import { defaultDetails } from "./pipeline";
import { budgetCheck, solve } from "./solver";
import { parseCheck } from "./validate";
import { findPlace, searchStarts, startFor } from "./world";

// The dates below are fixed, and the form refuses days that have passed.
vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T12:00:00Z") });

afterEach(() => vi.unstubAllEnvs());

const parse = (origin: string, destination: string, over = {}) => {
  const currency = HOME_CURRENCY[findPlace(origin)?.country ?? "PT"] ?? "EUR";
  return parseCheck({ origin, destination, departDate: "2027-05-10", days: 10, cabin: "economy", adults: 1, rooms: 1, budget: { EUR: 9000, ZAR: 180000, AUD: 15000, BRL: 54000 }[currency], currency, ...over });
};
const trip = (origin: string, destination: string, over = {}) => {
  const r = parse(origin, destination, over);
  if ("error" in r) throw new Error(r.error);
  return r.check;
};
const names = (q: string, near?: string) => searchStarts(q, "en", near).map((p) => p.name);
const hub = (home: string, far: string) => hubFor(findPlace(home)!, findPlace(far)!)?.code;

it("lists the cities with an airport in the launch countries, and no others", () => {
  expect(names("", "ZA")).toEqual(expect.arrayContaining(["Johannesburg", "Durban", "Gqeberha (Port Elizabeth)", "Bloemfontein", "East London", "George", "Kimberley", "Upington", "Mthatha", "Polokwane", "Richards Bay", "Kathu (Sishen)", "Plettenberg Bay", "Margate"]));
  expect(names("", "PT")).toEqual(expect.arrayContaining(["Lisbon", "Porto", "Madeira (Funchal)", "Porto Santo (Madeira)", "Ponta Delgada (Azores)", "Pico (Azores)", "Flores (Azores)"]));
  expect(names("", "AU")).toEqual(expect.arrayContaining(["Sydney", "Hobart", "Darwin", "Cairns", "Canberra", "Kalgoorlie", "Wagga Wagga", "Sunshine Coast", "Broken Hill"]));
  expect(names("", "BR")).toEqual(expect.arrayContaining(["São Paulo", "Rio de Janeiro", "Brasília", "Salvador", "Fernando de Noronha", "Caxias do Sul", "Dourados"]));
  expect(names("", "BR")).not.toEqual(expect.arrayContaining(["Sorocaba"]));
  for (const country of Object.keys(HOME_CURRENCY)) for (const p of searchStarts("", "en", country)) {
    expect(startFor(p.code)?.code, p.name).toBe(p.code);
    expect(p.country).toBe(country);
  }
  expect(names("london")).toEqual(["East London"]);
  expect(names("madrid")).toEqual([]);
});

it("finds a departure city by old name, code, country or a town nearby", () => {
  expect([names("port eliz")[0], names("PLZ")[0], names("bloem")[0], names("nelspruit")[0]]).toEqual(["Gqeberha (Port Elizabeth)", "Gqeberha (Port Elizabeth)", "Bloemfontein", "Mbombela (Nelspruit)"]);
  expect(names("australia").length).toBe(names("", "AU").length);
  expect(searchStarts("pretoria", "en")[0]).toMatchObject({ code: "JNB", nearestTo: "Pretoria" });
  expect(searchStarts("bragança", "pt")[0]).toMatchObject({ code: "OPO", nearestTo: "Bragança" });
  expect(searchStarts("lisboa", "pt")[0]).toMatchObject({ code: "LIS", name: "Lisboa" });
  expect([startFor("G964712")?.code, startFor("TYO")]).toEqual(["PBZ", undefined]);
});

it("refuses a start outside the launch countries, in Portuguese too", () => {
  const r = parse("MAD", "TYO");
  expect(r).toHaveProperty("error", expect.stringContaining("Portugal, South Africa, Australia or Brazil"));
  if ("error" in r) expect(sayer("pt")(r.error)).toBe("Por agora, as viagens começam em Portugal, na África do Sul, na Austrália ou no Brasil. Escolha uma cidade de partida da lista.");
});

it("connects smaller cities through a larger airport in their own country", () => {
  expect([hub("BFN", "LON"), hub("PLZ", "TYO"), hub("DUR", "LON"), hub("HOR", "PAR"), hub("CNS", "LON"), hub("HBA", "TYO"), hub("KGI", "DPS")]).toEqual(["JNB", "JNB", "JNB", "LIS", expect.stringMatching(/BNE|SYD|ADL|PER/), expect.stringMatching(/MEL|SYD/), "PER"]);
  expect([hub("BSB", "LON"), hub("CGR", "TYO"), hub("CXJ", "LIS")]).toEqual([expect.stringMatching(/SAO|RIO/), "SAO", expect.stringMatching(/SAO|RIO/)]);
  expect([hub("REC", "LIS"), hub("BSB", "LIS"), hub("SAO", "OPO"), hub("MAO", "BSB"), hub("CWB", "SAO")]).toEqual(Array(5).fill(undefined));
  expect([hub("JNB", "LON"), hub("BFN", "JNB"), hub("DUR", "CPT"), hub("DUR", "DXB"), hub("FAO", "LON"), hub("FNC", "PAR"), hub("LIS", "NYC")]).toEqual(Array(7).fill(undefined));
});

it.each(["DUR", "PLZ", "BFN", "UTN", "FNC", "HOR", "PXO", "CNS", "HBA", "DRW", "KGI", "MAO", "CXJ", "FEN"])("plans trips from %s, with the connection in the price and at least 90 minutes long", async (origin) => {
  for (const destination of ["LON", "TYO"]) {
    const check = trip(origin, destination);
    const { options } = await solve(check, defaultDetails(check), "full");
    expect(options.length, destination).toBeGreaterThan(0);
    for (const { flight } of options) {
      const home = hub(origin, destination);
      if (home) expect(flight.legs.map((l) => l.via)).toEqual([home, home]);
      for (const l of flight.legs) {
        expect(l.times.stops).toBeGreaterThanOrEqual(home ? 1 : 0);
        expect(l.times.stops).toBeLessThanOrEqual(2);
        if (l.times.stops) expect(l.times.minConnectionMinutes).toBeGreaterThanOrEqual(90);
      }
    }
  }
});

it("costs more from Bloemfontein than from Johannesburg", async () => {
  const flights = async (origin: string) => (await budgetCheck(trip(origin, "LON"))).split.flights;
  expect(await flights("BFN")).toBeGreaterThan(await flights("JNB"));
});

it("says where to connect when only direct flights are wanted, and tips the traveller otherwise", async () => {
  const direct = await budgetCheck(trip("BFN", "LON", { routing: "direct" }));
  expect(sayer("pt")(direct.message)).toBe("Não encontrámos voos diretos de Bloemfontein para esta viagem. Escolha \"Flexível\" para fazer escala num aeroporto maior, como o de Joanesburgo.");
  const tip = (await budgetCheck(trip("BFN", "LON"))).insights!.find((i) => i.title === "Connect through Johannesburg")!;
  expect([sayer("pt")(tip.title), sayer("pt")(tip.text)]).toEqual(["Escala em Joanesburgo", "Não contamos com um voo direto de Bloemfontein para Londres, por isso o preço inclui um voo com escala num aeroporto maior, como o de Joanesburgo. Reserve toda a viagem num só bilhete: se o primeiro voo se atrasar, a companhia deverá colocá-lo num voo posterior."]);
  expect((await budgetCheck(trip("JNB", "LON"))).insights!.some((i) => i.title.startsWith("Connect"))).toBe(false);
});

it("uses a town's nearest airport when an order names the town", () => {
  expect(trip("G964137", "LON").origin).toBe("JNB"); // Pretoria
});
