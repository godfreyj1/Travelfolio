import { describe, expect, it } from "vitest";
import { sayer } from "@/i18n/stored";
import { compromisesOf } from "./compromise";
import { budgetCheck, solve } from "./solver";
import { normalizeCheck } from "./trip";
import type { BudgetCheckInput } from "./types";

/** Godfrey's trip of 28 December 2026: the check said no and showed a total under the cap. */
const trip = (over: Partial<BudgetCheckInput> = {}) => normalizeCheck({
  origin: "JNB", destination: "LIS", tripType: "multi", stops: [{ code: "LIS", nights: 4 }, { code: "FAO", nights: 3 }, { code: "OPO", nights: 3 }], flightPattern: "return",
  extras: { insurance: false, dailySpend: false, seats: false }, departDate: "2027-05-10", days: 11, flexDays: 3, cabin: "economy", adults: 4, childAges: [], rooms: 2,
  budget: 1_000_000, currency: "ZAR", hotelStars: 3, stayType: "home", routing: "flexible", holidayTypes: ["cultural"], reason: "holiday", ...over,
});
const total = (r: Awaited<ReturnType<typeof budgetCheck>>) => Object.values(r.split).reduce((a, b) => a + b, 0);
/** A cap between the cheapest version of the trip and the cheapest version as requested. */
async function between(over: Partial<BudgetCheckInput> = {}) {
  const r = await solve(trip(over), undefined, "full", true);
  return trip({ ...over, budget: Math.round((r.cheapest!.total + r.asRequested!) / 2) });
}

describe("a budget that only fits a lower level", () => {
  it("says what changes, what that costs and what the request would cost", async () => {
    const check = await between();
    const r = await budgetCheck(check);
    expect(r).toMatchObject({ verdict: "adjusted", changes: [{ kind: "home", asked: 3, offered: 2 }] });
    expect(total(r)).toBeLessThanOrEqual(check.budget);
    expect(r.asRequested).toBeGreaterThan(check.budget);
    for (const lang of ["pt", "br"] as const) expect(sayer(lang)(r.message)).not.toMatch(/\b(your|trip)\b/);
  });

  it("shows the same plan as the preview, also several levels down", async () => {
    for (const over of [{ hotelStars: 5 }, { stayType: "hotel", hotelStars: 4, cabin: "business" }, { cabin: "business", returnCabin: "premium_economy" }] as Partial<BudgetCheckInput>[]) {
      const check = await between(over);
      const [r, preview] = [await budgetCheck(check), await solve(check, undefined, "full", true)];
      expect(r.verdict).toBe("adjusted");
      expect(r.changes).toEqual(compromisesOf(check, preview.closest));
      expect(total(r)).toBeCloseTo(preview.closest!.total, 0);
    }
  });

  it("doesn't call a trip impossible when a level it skipped at first fits", async () => {
    const full = await solve(trip({ hotelStars: 5 }), undefined, "full", true);
    const r = await budgetCheck(trip({ hotelStars: 5, budget: Math.ceil(full.cheapest!.total) }));
    expect(r).toMatchObject({ verdict: "adjusted", changes: [{ kind: "home", asked: 5, offered: 2 }] });
  });

  it("changes nothing when the request fits, or when nothing does", async () => {
    const [yes, no] = [await budgetCheck(trip()), await budgetCheck(trip({ budget: 5000 }))];
    expect([yes.verdict, yes.changes, no.verdict, no.changes]).toEqual(["feasible", undefined, "unrealistic", undefined]);
    expect(total(no)).toBeCloseTo(no.cheapestPossible, 0);
  });
});
