import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as track } from "@/app/api/track/route";
import { analyse, pickedRange } from "./analytics";
import { countCheck, countVisit, readTraffic } from "./traffic";
import type { BudgetCheckInput, Currency, Order } from "./types";

const DAY = { from: "2027-01-10", to: "2027-01-10" };
beforeEach(() => {
  vi.stubEnv("DATA_DIR", mkdtempSync(path.join(tmpdir(), "tf-")));
  vi.stubEnv("RENDER", "");
  vi.stubEnv("FX_EUR_BRL", "6");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

const check = (currency: Currency, days: number) => ({ currency, days, stops: [{ code: "LON" }] }) as BudgetCheckInput;
const paid = (id: string, currency: Currency, amount: number, days: number, rate: number, more: Partial<Order> = {}) => ({
  id, createdAt: "2027-01-10T09:00:00Z", status: "published", tier: "blueprint", check: check(currency, days),
  payments: [{ ref: id, processor: "stripe", mode: "live", tier: more.tier ?? "blueprint", amount, currency, paidAt: "2027-01-10T10:00:00Z", receiptNo: id, customerName: "", vat: { rate, treatment: "portugal" } }], ...more,
}) as Order;

it("counts a visit for the market the visitor is in, and keeps no address", async () => {
  const from = (ip: string) => track(new Request("http://x/api/track", { method: "POST", headers: { "x-forwarded-for": ip }, body: '{"source":"meta"}' }));
  await from("196.25.1.1");
  await from("193.136.128.1");
  await from("local");
  const t = await readTraffic();
  expect(t["2027-01-10"]).toMatchObject({ visits: { meta: 3 }, visitsByMarket: { ZAR: 1, EUR: 1, other: 1 } });
  expect(JSON.stringify(t)).not.toContain("196.25");
});

it("keeps visits from before countries were counted apart", async () => {
  await countVisit({ source: "meta" }, "BR");
  const t = await readTraffic();
  t["2027-01-10"].visits.meta = 5;
  const a = analyse([], t, [], DAY, true);
  expect(a).toMatchObject({ visitsUnsplit: 4, visitsElsewhere: 0 });
  expect(a.markets.find((m) => m.market === "BRL")).toMatchObject({ visits: 1 });
});

it("adds up markets in euros, after refunds, with and without each sale's own VAT", () => {
  const a = analyse([
    paid("a", "EUR", 61.5, 9, 23),
    paid("b", "BRL", 300, 9, 0),
    paid("c", "BRL", 300, 9, 0, { refunds: [{ id: "r", paymentRef: "c", amount: 150, currency: "BRL", status: "processed", at: "2027-01-10T11:00:00Z", reason: "" }] as unknown as Order["refunds"] }),
  ], {}, [], DAY, true);
  expect(a.markets.find((m) => m.market === "EUR")).toMatchObject({ eur: 61.5, eurNoVat: 50 });
  expect(a.markets.find((m) => m.market === "BRL")).toMatchObject({ gross: 600, eur: 75, eurNoVat: 75 });
  expect(a.totalEuros).toEqual({ eur: 136.5, eurNoVat: 125 });
});

it("gives each price its own row, per market and length of trip", async () => {
  for (const [days, price] of [[7, 33], [7, 33], [7, 25], [8, 56]]) await countCheck(check("EUR", days), "feasible", { source: "meta" }, price);
  const a = analyse([paid("a", "EUR", 33, 7, 23), paid("b", "EUR", 90, 7, 23, { tier: "assisted" })], await readTraffic(), [], DAY, true);
  expect(a.prices.map((p) => [p.product, p.price, p.checks, p.sold])).toEqual([["short", 33, 2, 1], ["short", 25, 1, 0], ["long", 56, 1, 0], ["assisted", 90, null, 1]]);
});

it("takes picked dates in either order and stays inside the records", () => {
  expect(pickedRange("2027-01-09", "2027-01-05", "2027-01-01")).toEqual({ from: "2027-01-05", to: "2027-01-09" });
  expect(pickedRange("0001-01-01", "2099-01-01", "2027-01-01")).toEqual({ from: "2027-01-01", to: "2027-01-10" });
  expect(pickedRange("2027-02-30", "2027-01-05", "2027-01-01")).toBeNull();
  expect(pickedRange(undefined, "2027-01-05", "2027-01-01")).toBeNull();
});
