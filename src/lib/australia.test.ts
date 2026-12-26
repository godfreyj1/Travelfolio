import { afterEach, expect, it, vi } from "vitest";
import { convert, eurTo, fmtExact, planningFee } from "./currency";
import { defaultDetails } from "./pipeline";
import { solve } from "./solver";
import { parseCheck } from "./validate";

// The dates below are fixed, and the form refuses days that have passed.
vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T12:00:00Z") });

afterEach(() => vi.unstubAllEnvs());

const trip = (origin: string, destination: string, over = {}) => {
  const r = parseCheck({ origin, destination, departDate: "2027-05-10", days: 10, cabin: "economy", adults: 1, rooms: 1, budget: 9000, currency: "AUD", ...over });
  if ("error" in r) throw new Error(r.error);
  return r.check;
};

it("prices in Australian dollars, told apart from US dollars", () => {
  expect([planningFee("blueprint", 7, "AUD"), planningFee("blueprint", 8, "AUD"), planningFee("assisted", 8, "AUD")]).toEqual([49, 79, 129]);
  expect(fmtExact(49, "AUD")).toBe("A$49");
  expect(fmtExact(49, "AUD", "pt")).toMatch(/^49\s(AU\$|AUD)$/);
});

it("uses the Australian rate, not the rand one", () => {
  vi.stubEnv("FX_EUR_ZAR", "19");
  expect(eurTo("AUD")).toBe(1.65);
  vi.stubEnv("FX_EUR_AUD", "1.7");
  expect([convert(100, "AUD"), convert(100, "ZAR")]).toEqual([170, 1900]);
});

it.each(["SYD", "MEL", "BNE", "PER", "ADL"])("plans trips from %s within a budget in Australian dollars", async (origin) => {
  for (const destination of ["DPS", "TYO", "LON"]) {
    const check = trip(origin, destination);
    const { options } = await solve(check, defaultDetails(check), "full");
    expect(options.length, destination).toBeGreaterThan(0);
    for (const o of options) expect(o.lines.reduce((s, l) => s + l.amount, 0), destination).toBeLessThanOrEqual(9000);
  }
});
