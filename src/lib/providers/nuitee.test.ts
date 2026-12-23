import { describe, expect, it } from "vitest";
import { hotelLink, occupancies, toOptions, type NuiteeHotel, type NuiteeRateHotel } from "./nuitee";
import type { SearchContext, StopPlan } from "./types";

const ctx = { check: { adults: 3, childAges: [7], rooms: 2, currency: "EUR" } } as unknown as SearchContext;
const stop: StopPlan = { code: "ROM", nights: 4, checkin: "2027-04-12", checkout: "2027-04-16" };

const hotels: NuiteeHotel[] = [
  { id: "a", name: "Hotel Centrale", stars: 3, address: "Via Roma 1", latitude: 41.9, longitude: 12.5 },
  { id: "b", name: "Hotel Medio", stars: 3, address: "Via Due 2", latitude: 41.91, longitude: 12.51 },
  { id: "c", name: "Hotel Lontano", stars: 3, address: "Via Tre 3", latitude: 42.0, longitude: 12.7 },
];
const rate = (id: string, total: number, fee = 0): NuiteeRateHotel => ({
  hotelId: id,
  roomTypes: [{ offerId: `o-${id}`, offerRetailRate: { amount: total, currency: "EUR" },
    rates: [{ boardName: "Breakfast included", taxesAndFees: fee ? [{ included: false, amount: fee, currency: "EUR" }] : null, cancellationPolicies: { refundableTag: "RFN" } }] }],
});

describe("Nuitée hotels", () => {
  it("spreads adults across rooms and puts children in the first room", () => {
    expect(occupancies(3, [7], 2)).toEqual([{ adults: 2, children: [7] }, { adults: 1, children: [] }]);
  });

  it("picks a central hotel and the cheapest hotel, priced per room-night", () => {
    const out = toOptions(hotels, [rate("a", 900), rate("b", 800, 40), rate("c", 480)], stop, 3, ctx, "Rome");
    expect(out.map((o) => [o.tier, o.name])).toEqual([["3-central", "Hotel Medio"], ["3-rail", "Hotel Lontano"]]);
    expect(out[0].nightly).toBe(100); // 800 / 4 nights / 2 rooms
    expect(out[0].taxesPerNight).toBe(5);
    expect(out[0].address).toBe("Via Due 2");
    expect(out[0].board).toBe("Breakfast included");
    expect(out[0].refundable).toBe(true);
  });

  it("links to the exact hotel", () => {
    expect(hotelLink(hotels[0], "Rome", stop, ctx)).toContain("ss=Hotel+Centrale%2C+Rome");
    process.env.NUITEE_WHITELABEL_URL = "https://book.example.com/";
    expect(hotelLink(hotels[0], "Rome", stop, ctx)).toMatch(/^https:\/\/book\.example\.com\/hotels\/a\?checkin=2027-04-12&checkout=2027-04-16&occupancies=/);
    delete process.env.NUITEE_WHITELABEL_URL;
  });

  it("ignores prices in other currencies", () => {
    const r = rate("a", 800); r.roomTypes[0].offerRetailRate = { amount: 800, currency: "USD" };
    expect(toOptions(hotels, [r], stop, 3, ctx, "Rome")).toEqual([]);
  });
});
