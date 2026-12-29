import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, expect, it, vi } from "vitest";
import { rightToCancel } from "./cancel";
import { canRevert, changed, changeUntil, revertChange, runChange } from "./change";
import { DEFAULT_FEES } from "./currency";
import { defaultDetails, draftOrder } from "./pipeline";
import { getOrder, saveOrder, updateOrder } from "./store";
import { addDays, normalizeCheck } from "./trip";
import type { BudgetCheckInput, Order } from "./types";

const day = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
const trip = (over: Partial<BudgetCheckInput> = {}) => normalizeCheck({
  origin: "LIS", destination: "ROM", tripType: "single", stops: [], flightPattern: "return", extras: { insurance: false, dailySpend: false, seats: false }, departDate: day, days: 6, flexDays: 0,
  cabin: "economy", adults: 1, childAges: [], rooms: 1, budget: 60000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday", ...over,
});
const now = async () => (await getOrder("o1"))!;
async function deliver(c = trip()) {
  await saveOrder({ id: "o1", createdAt: new Date().toISOString(), status: "paid", tier: "blueprint", check: c, details: { ...defaultDetails(c), name: "Ana", email: "ana@example.com" } } as Order);
  await draftOrder("o1");
  return now();
}
beforeEach(() => {
  vi.stubEnv("DATA_DIR", mkdtempSync(path.join(tmpdir(), "tf-")));
  for (const k of ["ANTHROPIC_API_KEY", "DUFFEL_ACCESS_TOKEN", "NUITEE_API_KEY"]) vi.stubEnv(k, "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("changes the stay once, keeps the delivery date and rights, and can go back once", async () => {
  const first = await deliver();
  expect((await Promise.all([runChange("o1", { hotelStars: 4 }), runChange("o1", { hotelStars: 5 })])).sort()).toEqual(["closed", "done"]);
  const o = await now();
  expect([o.check.hotelStars, o.options![0].hotels[0].stars, o.publishedAt, o.status]).toEqual([4, 4, first.publishedAt, "published"]);
  expect([o.check.departDate, o.check.days, o.check.budget]).toEqual([day, 6, 60000]);
  expect(rightToCancel(o, DEFAULT_FEES)).toEqual(rightToCancel(first, DEFAULT_FEES));
  expect([changeUntil(o), canRevert(o)]).toEqual([null, true]);
  expect(await revertChange("o1")).toBe(true);
  const back = await now();
  for (const k of ["check", "options", "itinerary", "entry", "insights"] as const) expect(back[k]).toEqual(first[k]);
  expect([await revertChange("o1"), await runChange("o1", { hotelStars: 4 })]).toEqual([false, "closed"]);
});

it("moves the whole trip, with the hire car, by at most three days", async () => {
  const car = { pickupCity: "ROM", pickupAt: "airport", pickupDate: addDays(day, 1), pickupTime: "10:00", dropoffCity: "ROM", dropoffAt: "city", dropoffDate: addDays(day, 3), dropoffTime: "10:00", carClass: "mini", transmission: "manual", driverAge: 40, extras: { childSeats: 0, gps: false, additionalDriver: false, fullCover: false } } as const;
  const c = trip({ carHire: car });
  expect(changed(c, { departDate: addDays(day, 3) })).toMatchObject({ departDate: addDays(day, 3), days: 6, carHire: { pickupDate: addDays(day, 4), dropoffDate: addDays(day, 6) } });
  for (const departDate of [day, addDays(day, 4), addDays(day, -4), "2027-02-31", "x", ""]) expect(changed(c, { departDate })).toBeNull();
  for (const hotelStars of [3, 1, 6, NaN, 3.5]) expect(changed(c, { hotelStars })).toBeNull();
  await deliver(c);
  expect(await runChange("o1", { departDate: addDays(day, -2) })).toBe("done");
  expect((await now()).options![0].hotels[0].checkin).toBe(addDays(day, -2));
});

it("leaves the plan and the free change alone when the new plan doesn't fit", async () => {
  const total = (await deliver()).options![0].lines.reduce((s, l) => s + l.amount, 0);
  const first = await deliver(trip({ budget: Math.ceil(total) }));
  expect(first.status).toBe("published");
  expect(await runChange("o1", { hotelStars: 5 })).toBe("no_fit");
  expect(await now()).toEqual(first);
  expect(changeUntil(first)).not.toBeNull();
});

it("never swaps a supplier's prices for our estimates", async () => {
  const o = await deliver();
  await updateOrder("o1", { options: o.options!.map((p) => ({ ...p, flight: { ...p.flight, source: "duffel" } })) });
  expect(await runChange("o1", { hotelStars: 4 })).toBe("failed");
  expect((await now()).change).toBeUndefined();
});

it("closes after 48 hours, a cancellation or a refund", async () => {
  const o = await deliver();
  const at = Date.parse(o.publishedAt!);
  expect([changeUntil(o, at + 47.9 * 36e5), changeUntil(o, at + 48 * 36e5)]).toEqual([new Date(at + 48 * 36e5).toISOString(), null]);
  expect(changeUntil({ ...o, status: "refunded" })).toBeNull();
  expect(changeUntil({ ...o, cancellation: { at: "x", name: "", amount: 1, currency: "EUR" } })).toBeNull();
});
