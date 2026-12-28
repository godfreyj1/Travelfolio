import { afterEach, describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n";
import { PT_FORMS } from "@/i18n/pt-forms";
import { compromisesOf } from "./compromise";
import { homesAtLevel, homeTypeIds, nuiteeHotels, type NuiteeRateHotel } from "./providers/nuitee";
import type { SearchContext, StopPlan } from "./providers/types";
import { solve } from "./solver";
import { bedroomsFor, bedroomsIn, HOME_LEVEL, homeRate } from "./stay";
import { normalizeCheck } from "./trip";
import type { BudgetCheckInput } from "./types";
import { parseCheck } from "./validate";

const trip = (over: Partial<BudgetCheckInput> = {}) => normalizeCheck({
  origin: "LIS", destination: "ROM", tripType: "single", stops: [], flightPattern: "return", extras: { insurance: false, dailySpend: false, seats: false },
  departDate: "2027-04-12", days: 8, flexDays: 0, cabin: "economy", adults: 4, childAges: [1, 7], rooms: 3, budget: 30000, currency: "EUR",
  hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "family", ...over,
});
const stay = async (over: Partial<BudgetCheckInput>) => (await solve(trip(over), undefined, "full", true)).options[0];

describe("an apartment or house", () => {
  it("is priced as one home, not as a room for each bedroom", async () => {
    const [home, hotel] = [await stay({ stayType: "home" }), await stay({ stayType: "hotel" })];
    const h = home.hotels[0];
    expect(h).toMatchObject({ rooms: 1, home: { bedrooms: 3 }, name: "Apartment or house in Rome, standard level, 3 bedrooms" });
    const lodging = (o: typeof home) => o.lines.find((l) => l.category === "lodging")!;
    expect(lodging(home).amount).toBe((h.nightly + h.taxesPerNight) * h.nights);
    expect(lodging(home).amount).toBeLessThan(lodging(hotel).amount);
    expect(lodging(home).detail).not.toContain("★");
    expect(hotel.hotels[0].home).toBeUndefined();
    expect(homeRate(3, 2)).toBeGreaterThan(homeRate(3, 10)); // the cleaning fee weighs more on a short stay
  });

  it("links to searches for homes that sleep the whole group", async () => {
    const h = (await stay({ stayType: "home" })).hotels[0];
    const booking = new URL(h.bookingUrl).searchParams;
    expect([booking.get("nflt"), booking.get("no_rooms"), booking.get("group_adults"), booking.getAll("age")]).toEqual(["ht_id=201;ht_id=220;ht_id=213", "1", "4", ["1", "7"]]);
    const airbnb = new URL(h.home!.compareUrl!);
    expect(airbnb.pathname).toMatch(/^\/s\/Rome.*\/homes$/);
    expect(Object.fromEntries(airbnb.searchParams)).toMatchObject({ checkin: "2027-04-12", adults: "4", children: "1", infants: "1", min_bedrooms: "3" });
  });

  it("is a choice on the form, and older requests stay hotels", () => {
    const body = { ...trip(), stops: [], departDate: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10) };
    expect(parseCheck({ ...body, stayType: "home" })).toMatchObject({ check: { stayType: "home" } });
    expect(parseCheck(body)).toMatchObject({ check: { stayType: "hotel" } });
    expect(parseCheck({ ...body, stayType: "tent" })).toHaveProperty("error");
  });

  it("has its levels in Portuguese, on the form and on the order page", () => {
    for (const level of Object.values(HOME_LEVEL)) {
      expect(PT_FORMS).toHaveProperty([level]);
      for (const lang of ["pt", "br"] as const) expect(translator(lang)(level)).toMatch(/^nível /);
    }
  });

  it("says so when the closest plan has a lower level", async () => {
    const plan = await stay({ stayType: "home", hotelStars: 2 });
    expect(compromisesOf(trip({ stayType: "home", hotelStars: 4 }), plan)).toEqual([{ kind: "home", asked: 4, offered: 2 }]);
  });
});

describe("Nuitée homes", () => {
  afterEach(() => vi.unstubAllGlobals());
  const rate = (i: number): NuiteeRateHotel => ({ hotelId: `h${i}`, roomTypes: [{ offerId: `o${i}`, offerRetailRate: { amount: i * 100, currency: "EUR" }, rates: [{}] }] });

  it("knows which types are let as a whole", () => {
    const types = ["Hotels", "Apartments", "Aparthotels", "Hostels", "Villas", "Vacation Homes", "Holiday homes", "Guest houses", "Apartment hotel"];
    expect(homeTypeIds(types.map((name, id) => ({ id, name }))).map((i) => types[i])).toEqual(["Apartments", "Villas", "Vacation Homes", "Holiday homes"]);
  });
  it("splits homes into four levels by price, or none when there are too few", () => {
    const rates = [8, 3, 1, 6, 2, 7, 5, 4].map(rate);
    expect([2, 3, 4, 5].map((l) => homesAtLevel(rates, l).map((r) => r.hotelId))).toEqual([["h1", "h2"], ["h3", "h4"], ["h5", "h6"], ["h7", "h8"]]);
    expect(homesAtLevel(rates.slice(0, 3), 3)).toEqual([]);
  });
  it("reads bedrooms from room names, and suggests one for every two people", () => {
    expect(["Two-Bedroom Apartment", "Apartment, 3 Bedrooms", "2BR Flat", "Deluxe Studio", "Apartment with 2 Double Beds", "2 Room Apartment"].map(bedroomsIn)).toEqual([2, 3, 2, 0, undefined, undefined]);
    expect([1, 2, 4, 5, 17].map(bedroomsFor)).toEqual([1, 1, 2, 3, 5]);
  });
  it("leaves out flats too small for the group, and looks around the map point where our name is no town", async () => {
    const unit = (id: string, amount: number, name: string, maxOccupancy: number) => ({ offerId: id, offerRetailRate: { amount, currency: "EUR" }, rates: [{ name, maxOccupancy }] });
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(url);
      return Response.json({ data: url.includes("hotelTypes") ? [{ id: 201, name: "Apartments" }]
        : url.includes("/data/hotels") ? [1, 2, 3, 4, 5].map((i) => ({ id: `h${i}`, name: `Casa ${i}`, address: `Rua ${i}`, latitude: 37, longitude: -7.9 }))
          : [1, 2, 3, 4].map((i) => ({ hotelId: `h${i}`, roomTypes: [unit("a", 10, "Three-Bedroom Apartment", 4), unit("b", 20, "Studio", 8), unit("c", 100 * i, "Three-Bedroom Apartment", 6)] }))
            .concat([{ hotelId: "h5", roomTypes: [unit("d", 5, "One-Bedroom Apartment", 6)] }]) });
    });
    const ctx = { check: trip({ stayType: "home" }) } as SearchContext;
    const [home] = await nuiteeHotels.search(ctx, { code: "FAO", nights: 1, checkin: "2027-04-12", checkout: "2027-04-13" }, 2);
    expect(home).toMatchObject({ name: "Casa 1", nightly: 100, home: { unit: "Three-Bedroom Apartment", sleeps: 6 } });
    const search = urls.filter((u) => u.includes("/data/hotels"));
    expect(search).toHaveLength(1);
    expect(Object.fromEntries(new URL(search[0]).searchParams)).toMatchObject({ latitude: "37.01", longitude: "-7.97", radius: "25000", hotelTypeIds: "201" });
    expect(search[0]).not.toContain("cityName");
  });
  it("searches once per stop, with the whole group in one home", async () => {
    const fetched = vi.fn(async (...[url]: [string, RequestInit?]) => Response.json({ data: url.includes("hotelTypes") ? [{ id: 201, name: "Apartments" }, { id: 204, name: "Hotels" }]
      : url.includes("/data/hotels") ? [1, 2, 3, 4].map((i) => ({ id: `h${i}`, name: `Casa ${i}`, address: `Via ${i}`, latitude: 41.9 + i / 1000, longitude: 12.5 })) : [1, 2, 3, 4].map(rate) }));
    vi.stubGlobal("fetch", fetched);
    const stop: StopPlan = { code: "ROM", nights: 1, checkin: "2027-04-12", checkout: "2027-04-13" };
    const ctx = { check: trip({ stayType: "home" }) } as SearchContext;
    const [basic, luxury] = [await nuiteeHotels.search(ctx, stop, 2), await nuiteeHotels.search(ctx, stop, 5)];
    expect([basic[0], luxury[0]]).toMatchObject([{ name: "Casa 1", nightly: 100, rooms: 1, stars: 2, home: { bedrooms: 3 } }, { name: "Casa 4", nightly: 400, stars: 5 }]);
    expect(fetched).toHaveBeenCalledTimes(3);
    expect(fetched.mock.calls[1][0]).toContain("hotelTypeIds=201&");
    expect(JSON.parse(String(fetched.mock.calls[2][1]!.body)).occupancies).toEqual([{ adults: 4, children: [1, 7] }]);
    expect(new URL(basic[0].bookingUrl).searchParams.get("ss")).toBe("Casa 1, Rome");
  });
});
