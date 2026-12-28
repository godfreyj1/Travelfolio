import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alerts } from "./attention";
import { rightToCancel } from "./cancel";
import { DEFAULT_FEES } from "./currency";
import { compromisesOf } from "./compromise";
import { afterPlan, answerTradeoff, isDelivered } from "./deliver";
import { correctEmail, retryConfirmations, sendConfirmation } from "./order-mail";
import { defaultDetails, draftOrder, draftSafely } from "./pipeline";
import { recheckUntil, runRecheck } from "./recheck";
import { getOrder, saveOrder, updateOrder } from "./store";
import { normalizeCheck } from "./trip";
import type { BudgetCheckInput, Order, PlanOption } from "./types";

const sent = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: sent }) } }));

const check = (over: Partial<BudgetCheckInput> = {}) => normalizeCheck({
  origin: "LIS", destination: "ROM", tripType: "single", stops: [], flightPattern: "return", extras: { insurance: false, dailySpend: false, seats: false }, departDate: "2027-04-12", days: 6, flexDays: 0,
  cabin: "economy", adults: 1, childAges: [], rooms: 1, budget: 60000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday", ...over,
});
const paid = (c = check(), over: Partial<Order> = {}) => {
  const at = new Date(Date.now() - 1000).toISOString();
  return saveOrder({
    id: "o1", createdAt: at, status: "paid", tier: "blueprint", check: c, bookingRef: "TRV-ABC234", details: { ...defaultDetails(c), name: "Ana", email: "ana@example.com" },
    agreement: { at, termsVersion: "1", startNow: true, blueprintFee: 29 },
    payments: [{ ref: "cs_1", processor: "stripe", mode: "live", tier: "blueprint", amount: 29, currency: "EUR", paidAt: at, receiptNo: "TF-2027-00001", customerName: "Ana" }], ...over,
  });
};
const now = async () => (await getOrder("o1"))!;
const right = async () => rightToCancel(await now(), DEFAULT_FEES);

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  for (const [k, v] of Object.entries({ MAIL_HOST: "smtp.example.com", MAIL_USER: "info@example.com", MAIL_PASSWORD: "x", PUBLIC_BASE_URL: "https://travelfolio.example", ANTHROPIC_API_KEY: "", DUFFEL_ACCESS_TOKEN: "", NUITEE_API_KEY: "" })) vi.stubEnv(k, v);
  sent.mockReset().mockResolvedValue({});
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("the confirmation email comes before delivery", () => {
  it("delivers at once when it is sent, which ends the right to cancel", async () => {
    await paid();
    await draftSafely("o1");
    const o = await now();
    expect(o.status).toBe("published");
    expect(o.confirmationSentAt! <= o.publishedAt!).toBe(true);
    expect(await right()).toEqual({ can: false, why: "delivered" });
  });
  it("holds the plan while it fails, tells staff, and opens it when a retry works", async () => {
    sent.mockRejectedValue(new Error("down"));
    await paid();
    await draftSafely("o1");
    expect(await now()).toMatchObject({ status: "drafted" });
    expect(isDelivered(await now())).toBe(false);
    expect((await right()).can).toBe(true);
    expect(alerts([await now()]).some((a) => a.text.startsWith("Blueprint ready but held"))).toBe(true);
    sent.mockResolvedValue({});
    await retryConfirmations();
    expect((await now()).status).toBe("published");
    expect(await right()).toEqual({ can: false, why: "delivered" });
  });
  it("lets the customer correct a mistyped address, but not once it was sent", async () => {
    sent.mockRejectedValue(new Error("no such user"));
    await paid();
    await draftSafely("o1");
    sent.mockReset().mockResolvedValue({});
    expect(await correctEmail("o1", "anna@example.com")).toBe(true);
    expect(sent.mock.calls[0][0].to.address).toBe("anna@example.com");
    expect((await now()).status).toBe("published");
    expect(await correctEmail("o1", "thief@example.com")).toBe(false);
    expect((await now()).details!.email).toBe("anna@example.com");
  });
  it("never opens a cancelled purchase", async () => {
    sent.mockRejectedValue(new Error("down"));
    await paid();
    await draftSafely("o1");
    await updateOrder("o1", { cancellation: { at: new Date().toISOString(), name: "Ana", amount: 29, currency: "EUR" } });
    sent.mockResolvedValue({});
    await sendConfirmation("o1");
    await draftOrder("o1");
    expect((await now()).publishedAt).toBeUndefined();
  });
  it("isn't needed for a demo payment", async () => {
    vi.stubEnv("MAIL_HOST", "");
    await paid(check(), { demoPayment: true });
    await draftSafely("o1");
    expect((await now()).status).toBe("published");
  });
});

describe("a trade-off", () => {
  const poor = () => check({ budget: 100 });
  it("is offered before delivery when the plan is over the cap, or inside it with a lower cabin or hotel", async () => {
    await paid(poor());
    await draftSafely("o1");
    const o = await now();
    expect(o.status).toBe("needs_choice");
    expect(isDelivered(o)).toBe(false);
    expect(compromisesOf(o.check, o.options![0])[0]).toMatchObject({ kind: "budget" });
    expect(sent.mock.calls.map((c) => c[0].subject)).toEqual([expect.stringContaining("is confirmed"), expect.stringContaining("We need your decision")]);

    const full = o.options![0].total;
    await saveOrder({ ...(await paid(check({ cabin: "business", hotelStars: 5, budget: full * 2 }))) });
    await draftOrder("o1");
    const p = await now();
    expect(p.status).toBe("needs_choice");
    expect(p.options![0].underCapBy).toBeGreaterThanOrEqual(0);
    expect(compromisesOf(p.check, p.options![0]).some((c) => c.kind !== "budget")).toBe(true);
  });
  it("accepted: opens the plan, after which it can't be declined", async () => {
    await paid(poor());
    await draftSafely("o1");
    const { offeredAt } = (await now()).tradeoff!;
    expect(await answerTradeoff("o1", "2020-01-01T00:00:00Z", true)).toBe(false); // not the plan they saw
    expect(await answerTradeoff("o1", offeredAt, true)).toBe(true);
    expect(await now()).toMatchObject({ status: "published", tradeoff: { answer: "accepted" } });
    expect(await answerTradeoff("o1", offeredAt, false)).toBe(false);
    expect(await right()).toEqual({ can: false, why: "delivered" });
  });
  it("declined: a full refund is due and the plan never opens", async () => {
    await paid(poor());
    await draftSafely("o1");
    const { offeredAt } = (await now()).tradeoff!;
    expect((await Promise.all([true, false].map((yes) => answerTradeoff("o1", offeredAt, !yes)))).filter(Boolean)).toHaveLength(1);
    const o = await now();
    expect(o).toMatchObject({ tradeoff: { answer: "declined" }, cancellation: { amount: 29 } });
    expect(alerts([o]).map((a) => a.text)).toEqual([expect.stringContaining("refund €29")]);
    await draftOrder("o1");
    expect(afterPlan(await now())).toEqual({});
    expect((await now()).publishedAt).toBeUndefined();
  });
  it("accepted while the confirmation email fails: stays closed until it is sent", async () => {
    sent.mockRejectedValue(new Error("down"));
    await paid(poor());
    await draftSafely("o1");
    await answerTradeoff("o1", (await now()).tradeoff!.offeredAt, true);
    expect((await now()).status).toBe("drafted");
    sent.mockResolvedValue({});
    await sendConfirmation("o1");
    expect((await now()).status).toBe("published");
  });
});

describe("the price recheck", () => {
  const segment = (from: string, to: string, day: string, number: string) => ({ marketing_carrier: { name: "TAP", iata_code: "TP" }, marketing_carrier_flight_number: number, origin: { iata_code: from }, destination: { iata_code: to }, departing_at: `${day}T08:00:00`, arriving_at: `${day}T11:00:00` });
  const offer = (total: string, number: string) => ({ id: total, total_amount: total, total_currency: "EUR", owner: { name: "TAP", iata_code: "TP" }, live_mode: true, slices: [{ segments: [segment("LIS", "ROM", "2027-04-12", number)] }, { segments: [segment("ROM", "LIS", "2027-04-17", "2")] }], passengers: [{ baggages: [{ type: "checked", quantity: 1 }] }] });
  const answer = (...offers: unknown[]) => vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data: { offers } })));

  /** A delivered plan on TP 1 and TP 2 for 200. */
  async function delivered() {
    await paid();
    await draftSafely("o1");
    vi.stubEnv("DUFFEL_ACCESS_TOKEN", "x");
    const o = await now();
    const legs = [["LIS", "ROM", "2027-04-12", "1"], ["ROM", "LIS", "2027-04-17", "2"]].map(([from, to, date, n], i) => ({ ...o.options![0].flight.legs[i], from, to, cabin: "economy" as const, times: { ...o.options![0].flight.legs[i].times, date }, flights: [{ airline: "TAP", airlineCode: "TP", flightNumber: `TP ${n}`, from, to, departAt: `${date}T08:00`, arriveAt: `${date}T11:00` }] }));
    const p: PlanOption = { ...o.options![0], flight: { ...o.options![0].flight, legs, source: "duffel", bagsIncluded: 1 }, lines: o.options![0].lines.map((l) => (l.category === "flights" ? { ...l, amount: 200 } : l)) };
    await updateOrder("o1", { options: [p] });
    return p;
  }

  it("prices the same flights once, and changes neither the plan nor any right", async () => {
    const plan = await delivered();
    answer(offer("90", "77"), offer("250", "1"));
    expect((await Promise.all([runRecheck("o1"), runRecheck("o1")])).sort()).toEqual(["closed", "done"]);
    const o = await now();
    expect(o.recheck!.plans).toEqual([{ key: plan.key, title: plan.title, parts: [{ category: "flights", was: 200, now: 250, test: false }], total: plan.total + 50 }]);
    expect(o.options).toEqual([plan]);
    expect(o).toMatchObject({ status: "published" });
    expect(o.cancellation).toBeUndefined();
  });
  it("says when a flight is gone, and isn't used up when the supplier can't be reached", async () => {
    await delivered();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 503 })));
    expect(await runRecheck("o1")).toBe("failed");
    answer(offer("90", "77"));
    expect(await runRecheck("o1")).toBe("done");
    expect((await now()).recheck!.plans[0]).toMatchObject({ parts: [{ now: null }], total: null });
  });
  it("is for 48 hours, and only for prices from a supplier", async () => {
    const plan = await delivered();
    const o = await now();
    const t = Date.parse(o.publishedAt!);
    expect(recheckUntil(o, t + 47.9 * 36e5)).toBe(new Date(t + 48 * 36e5).toISOString());
    expect(recheckUntil(o, t + 48 * 36e5)).toBeNull();
    expect(recheckUntil({ ...o, options: [{ ...plan, flight: { ...plan.flight, source: "estimate" } }] }, t)).toBeNull();
    expect(recheckUntil({ ...o, status: "needs_choice", publishedAt: undefined }, t)).toBeNull();
  });
});
