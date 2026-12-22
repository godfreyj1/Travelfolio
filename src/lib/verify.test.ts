import { describe, expect, it } from "vitest";
import { solve } from "./solver";
import { normalizeCheck } from "./trip";
import type { BlueprintDetails, BudgetCheckInput } from "./types";
import { allLive, anyFailed, verifyBlueprint } from "./verify";

const check: BudgetCheckInput = normalizeCheck({
  origin: "LIS", destination: "ROM", tripType: "multi", stops: [{ code: "ROM", nights: 4 }, { code: "FLR", nights: 3 }],
  flightPattern: "open_jaw", extras: { insurance: false, dailySpend: false, seats: false },
  departDate: "2027-04-12", days: 0, flexDays: 0, cabin: "economy", adults: 1, childAges: [], rooms: 1,
  budget: 3000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday",
});
const details: BlueprintDetails = { email: "a@b.c", name: "A", nationality: "Portugal", country: "PT", bags: 1, fareFlex: "nonrefundable", maxStops: 2, minLayoverHours: 1.5, neighbourhood: "any", ground: ["public"], priority: "cabin" };

describe("verifyBlueprint", () => {
  it("passes the rule checks but never calls an estimate live", async () => {
    const { options } = await solve(check, details, "full", true);
    const checks = verifyBlueprint(check, details, options, true);
    expect(anyFailed(checks)).toBe(false);
    expect(checks.find((c) => c.part === "Hotels")?.status).toBe("estimate");
    expect(checks.find((c) => c.part === "Entry & visa rules")?.status).toBe("estimate");
    expect(allLive(checks)).toBe(false);
  });

  it("fails when a total doesn't add up or the plan is over the cap", async () => {
    const { options } = await solve(check, details, "full", true);
    const broken = [{ ...options[0], total: options[0].total + 50, underCapBy: -10 }];
    const checks = verifyBlueprint(check, details, broken, false);
    expect(checks.find((c) => c.part === "Budget arithmetic")?.status).toBe("failed");
    expect(checks.find((c) => c.part === "Hard budget cap")?.status).toBe("failed");
  });

  it("fails when there are no flights", () => {
    expect(anyFailed(verifyBlueprint(check, details, [], false))).toBe(true);
  });
});

describe("test-mode supplier data", () => {
  it("labels a Duffel test-mode fare as not live", async () => {
    const { options } = await solve(check, details, "full", true);
    const test = [{ ...options[0], flight: { ...options[0].flight, source: "duffel-test" } }];
    const flights = verifyBlueprint(check, details, test, false).find((c) => c.part === "Flights");
    expect(flights?.status).toBe("estimate");
    expect(flights?.note).toMatch(/Test-mode/);
  });
});
