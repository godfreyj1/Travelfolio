import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, expect, it, vi } from "vitest";
import { defaultDetails } from "./pipeline";
import { findShared, shareKeyFor } from "./share";
import { budgetCheck, solve } from "./solver";
import { getOrder, saveOrder, updateOrder } from "./store";
import type { Order } from "./types";
import { parseCheck } from "./validate";
import { verifyBlueprint } from "./verify";

beforeEach(() => vi.stubEnv("DATA_DIR", mkdtempSync(path.join(tmpdir(), "tf-"))));

const soon = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
const parse = (over: object = {}) => {
  const r = parseCheck({ origin: "LIS", destination: "TYO", tripType: "single", departDate: soon, days: 9, cabin: "business", adults: 2, rooms: 1, budget: 6000, currency: "EUR", hotelStars: 3, ...over });
  if ("error" in r) throw new Error(r.error);
  return r.check;
};

it("plans only the ground part for someone who has flights, from the day they land", async () => {
  const check = parse({ ownFlights: true, flexDays: 3, routing: "direct", extras: { seats: true, insurance: true } });
  const { options } = await solve(check, defaultDetails(check), "full", true);
  expect(options.length).toBeGreaterThan(1);
  for (const o of options) {
    expect(o.lines.map((l) => l.category)).not.toContain("flights");
    expect(o.lines.reduce((s, l) => s + l.amount, 0)).toBe(o.total);
    expect([o.hotels[0].checkin, o.hotels[0].nights]).toEqual([soon, 8]);
  }
  expect(options.map((o) => o.title).join()).not.toMatch(/cabin|flight/);
  const checks = verifyBlueprint(check, defaultDetails(check), options, true);
  expect(checks.filter((c) => c.status === "failed" || c.part === "Flights" || c.part === "Connections")).toEqual([]);
  const quick = await budgetCheck(check);
  expect([quick.verdict, quick.split.flights]).toEqual(["feasible", 0]);
  expect(quick.insights?.some((i) => i.kind === "dates")).toBe(false);
});

it("still covers every move between cities, and the way back when flying home from the first one", async () => {
  const stops = [{ code: "ROM", nights: 3 }, { code: "FLR", nights: 3 }];
  const hops = async (flightPattern: string) => { const c = parse({ ownFlights: true, tripType: "multi", stops, flightPattern }); return (await solve(c, defaultDetails(c), "full", true)).options[0].hops.length; };
  expect([await hops("open_jaw"), await hops("return"), await hops("multi_city")]).toEqual([1, 2, 1]);
});

it("shares a plan at its own address only while companions may see it", async () => {
  const check = parse({ cabin: "economy" });
  const { options } = await solve(check, defaultDetails(check), "full", true);
  await saveOrder({ id: "a", createdAt: new Date().toISOString(), status: "preview", tier: "blueprint", check, options } as Order);
  const key = await shareKeyFor("a");
  expect(key).toMatch(/^[\w-]{16}$/);
  expect(await shareKeyFor("a")).toBe(key);
  expect((await findShared(key!))?.id).toBe("a");
  expect([await findShared("a"), await findShared(""), await shareKeyFor("nope")]).toEqual([null, null, null]);
  for (const status of ["paid", "needs_choice", "drafted", "refunded"] as const) {
    await updateOrder("a", { status });
    expect(await findShared(key!)).toBeNull();
  }
  await updateOrder("a", { status: "published", publishedAt: new Date().toISOString() });
  expect((await findShared(key!))?.id).toBe("a");
  expect((await getOrder("a"))?.shareKey).toBe(key);
});
