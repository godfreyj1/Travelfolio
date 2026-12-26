import { afterEach, expect, it, vi } from "vitest";
import { eurTo, fmt, fmtExact, planningFee } from "./currency";
import { startCheckout } from "./payments";
import { defaultDetails } from "./pipeline";
import { solve } from "./solver";
import type { Lang } from "./i18n";
import type { Order } from "./types";
import { parseCheck } from "./validate";

// The dates below are fixed, and the form refuses days that have passed.
vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T12:00:00Z") });

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const plain = (s: string) => s.replace(/\s/g, " ");

it("prices in reais, written the Brazilian way on Portuguese pages", () => {
  expect([planningFee("blueprint", 7, "BRL"), planningFee("blueprint", 8, "BRL"), planningFee("assisted", 8, "BRL")]).toEqual([149, 269, 429]);
  expect(plain(fmtExact(149, "BRL"))).toBe("R$149");
  expect(plain(fmt(12000, "BRL", "pt"))).toBe("R$ 12.000");
});

it("uses the rate for reais, and not another currency's", () => {
  vi.stubEnv("FX_EUR_AUD", "1.7");
  expect(eurTo("BRL")).toBe(6);
  vi.stubEnv("FX_EUR_BRL", "6.2");
  expect(eurTo("BRL")).toBe(6.2);
});

it.each(["SAO", "RIO", "BSB", "REC"])("plans trips from %s within a budget in reais", async (origin) => {
  for (const destination of ["LIS", "BUE", "NYC", "FEN"]) {
    const r = parseCheck({ origin, destination, departDate: "2027-05-10", days: 8, cabin: "economy", adults: 1, rooms: 1, budget: 30000, currency: "BRL" });
    if ("error" in r) throw new Error(r.error);
    const { options } = await solve(r.check, defaultDetails(r.check), "full");
    expect(options.length, destination).toBeGreaterThan(0);
    for (const o of options) expect(o.lines.reduce((s, l) => s + l.amount, 0), destination).toBeLessThanOrEqual(30000);
  }
});

it("asks Stripe for reais in Brazilian Portuguese, and leaves it to offer Pix", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  const sent: URLSearchParams[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => { sent.push(init.body as URLSearchParams); return Response.json({ id: "cs_1", url: "https://stripe.test" }); });
  const order = (currency: string, lang: Lang) => ({ id: "a", tier: "blueprint", lang, fee: { amount: 149, currency } }) as unknown as Order;
  await startCheckout(order("BRL", "pt"), "https://example.com");
  await startCheckout(order("EUR", "pt"), "https://example.com");
  await startCheckout(order("BRL", "en"), "https://example.com");
  expect(sent.map((b) => b.get("locale"))).toEqual(["pt-BR", "pt", "en-GB"]);
  expect([sent[0].get("line_items[0][price_data][currency]"), sent[0].get("line_items[0][price_data][unit_amount]")]).toEqual(["brl", "14900"]);
  expect([...sent[0].keys()].some((k) => k.startsWith("payment_method"))).toBe(false);
});
