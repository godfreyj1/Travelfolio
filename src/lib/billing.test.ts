import { createHmac } from "crypto";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as paystackHook } from "@/app/api/webhooks/paystack/route";
import { analyse, rangeFor } from "./analytics";
import { applyRefundNotice, confirmPayment, ledger, paymentsOf, refundPayment, setRefund, vatInside } from "./billing";
import { toCsv } from "./csv";
import { processorFor, startCheckout, stripeSigned } from "./payments";
import { changeSettings } from "./settings";
import { addStaff, authenticate, changeStaff, createSession, listStaff, OWNER, readSession } from "./staff";
import { getOrder, listOrders, saveOrder } from "./store";
import { parseAttribution } from "./traffic";
import type { Order, PaymentAttempt } from "./types";

vi.mock("next/server", () => ({ after: () => undefined }));

const check = { origin: "JNB", destination: "MRU", tripType: "single", stops: [{ code: "MRU", nights: 6 }], days: 7, departDate: "2027-03-01", currency: "ZAR", budget: 60000 } as unknown as Order["check"];
const attempt = (ref: string, over: Partial<PaymentAttempt> = {}): PaymentAttempt => ({ ref, processor: "paystack", mode: "live", tier: "blueprint", amount: 490, currency: "ZAR", startedAt: "2026-12-01T10:00:00Z", ...over });
const order = (id: string, over: Partial<Order> = {}) => saveOrder({
  id, createdAt: "2026-12-01T09:00:00Z", status: "awaiting_payment", tier: "blueprint", check, fee: { amount: 490, currency: "ZAR" },
  details: { name: "Thandi", email: "t@example.com" } as Order["details"], attempts: [attempt(`tf_${id}_1`)], ...over,
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const paid = (amount = 49000) => reply({ status: true, data: { status: "success", amount, currency: "ZAR", fees: 1500 } });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  process.env.PAYSTACK_SECRET_KEY = "sk_live_x";
  process.env.ADMIN_PASSWORD = "owner-password";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("payments", () => {
  it("sends euro and rand to Stripe even if a Paystack key is still set", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    try {
      expect([processorFor("EUR"), processorFor("ZAR")]).toEqual(["stripe", "stripe"]);
      fetchMock.mockImplementation(async () => reply({ id: "cs_test_1", url: "https://checkout.stripe.com/x" }));
      await order("z");
      const { attempt: a } = await startCheckout((await getOrder("z"))!, "http://x");
      const [url, init] = fetchMock.mock.calls[0];
      const sent = init!.body as URLSearchParams;
      expect(url).toBe("https://api.stripe.com/v1/checkout/sessions");
      expect(sent.get("line_items[0][price_data][currency]")).toBe("zar");
      expect(sent.get("line_items[0][price_data][unit_amount]")).toBe("49000");
      expect(a).toMatchObject({ processor: "stripe", mode: "test", currency: "ZAR", ref: "cs_test_1" });
      vi.stubEnv("PAYSTACK_ENABLED", "1");
      expect([processorFor("EUR"), processorFor("ZAR")]).toEqual(["stripe", "paystack"]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("records a payment once when the return page and the webhook arrive together", async () => {
    await order("a");
    fetchMock.mockImplementation(async () => paid());
    const r = await Promise.all([confirmPayment("a", "tf_a_1"), confirmPayment("a", "tf_a_1")]);
    expect(r.filter((x) => x.first)).toHaveLength(1);
    const o = (await getOrder("a"))!;
    expect(o.status).toBe("paid");
    expect(o.payments).toHaveLength(1);
    expect(o.payments![0]).toMatchObject({ processorFee: 15, receiptNo: expect.stringMatching(/^TF-\d{4}-00001$/) });
  });

  it("refuses the wrong amount and unknown references", async () => {
    await order("a");
    fetchMock.mockImplementation(async () => paid(100));
    expect(await confirmPayment("a", "tf_a_1")).toEqual({ paid: false, first: false });
    expect(await confirmPayment("a", "tf_other")).toEqual({ paid: false, first: false });
    expect((await getOrder("a"))!.status).toBe("awaiting_payment");
  });

  it("accepts an earlier checkout and keeps what was actually bought", async () => {
    await order("a", { tier: "assisted", fee: { amount: 1350, currency: "ZAR" }, attempts: [attempt("tf_a_1"), attempt("tf_a_2", { tier: "assisted", amount: 1350 })] });
    fetchMock.mockImplementation(async () => paid());
    await confirmPayment("a", "tf_a_1");
    expect(await getOrder("a")).toMatchObject({ status: "paid", tier: "blueprint", fee: { amount: 490 } });
    fetchMock.mockImplementation(async () => paid(135000));
    expect(await confirmPayment("a", "tf_a_2")).toEqual({ paid: true, first: false });
    expect(ledger([(await getOrder("a"))!]).filter((p) => p.duplicate)).toHaveLength(1);
  });

  it("numbers live and test receipts separately", async () => {
    await Promise.all([order("a"), order("b"), order("c", { attempts: [attempt("tf_c_1", { mode: "test" })] })]);
    fetchMock.mockImplementation(async () => paid());
    for (const id of ["a", "c", "b"]) await confirmPayment(id, `tf_${id}_1`);
    const numbers = (await listOrders()).flatMap(paymentsOf).map((p) => p.receiptNo.replace(/\d{4}-/, "")).sort();
    expect(numbers).toEqual(["TEST-00001", "TF-00001", "TF-00002"]);
  });

  it("webhook needs a valid signature", async () => {
    await order("a");
    fetchMock.mockImplementation(async () => paid());
    const body = JSON.stringify({ event: "charge.success", data: { reference: "tf_a_1" } });
    const send = (sig: string) => paystackHook(new Request("http://x/", { method: "POST", body, headers: { "x-paystack-signature": sig } }));
    expect((await send("bad")).status).toBe(401);
    expect((await getOrder("a"))!.status).toBe("awaiting_payment");
    expect((await send(createHmac("sha512", "sk_live_x").update(body).digest("hex"))).status).toBe(200);
    expect((await getOrder("a"))!.status).toBe("paid");
  });

  it("checks Stripe signatures and their age", () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec";
    const v1 = createHmac("sha256", "whsec").update("1000.{}").digest("hex");
    expect(stripeSigned("{}", `t=1000,v1=zz,v1=${v1},payload=x`, 1000_000)).toBe(true);
    expect(stripeSigned("{}", `t=1000,v1=${v1}`, 2000_000)).toBe(false);
    expect(stripeSigned("{ }", `t=1000,v1=${v1}`, 1000_000)).toBe(false);
  });
});

describe("refunds", () => {
  const published = async () => {
    await order("a");
    fetchMock.mockImplementation(async () => paid());
    await confirmPayment("a", "tf_a_1");
    fetchMock.mockReset();
  };

  it("two clicks can't refund more than was paid", async () => {
    await published();
    fetchMock.mockImplementation(async () => reply({ status: true, data: { id: 7, status: "pending" } }));
    const r = await Promise.allSettled([1, 2].map(() => refundPayment("a", "tf_a_1", 490, "no fit", OWNER, false)));
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toMatchObject({ transaction: "tf_a_1", amount: 49000 });
    expect((await getOrder("a"))!.status).toBe("refunded");
  });

  it("a partial refund leaves the order open; a refused one frees the amount", async () => {
    await published();
    fetchMock.mockImplementation(async () => reply({ status: true, data: { id: 7, status: "processed" } }));
    await refundPayment("a", "tf_a_1", 100.5, "goodwill", OWNER, false);
    expect((await getOrder("a"))!.status).toBe("paid");
    await expect(refundPayment("a", "tf_a_1", 400, "too much", OWNER, false)).rejects.toThrow("389.5");
    fetchMock.mockImplementation(async () => reply({ status: false, message: "Insufficient balance" }, 400));
    expect((await refundPayment("a", "tf_a_1", 389.5, "rest", OWNER, false)).status).toBe("failed");
    expect(ledger([(await getOrder("a"))!])[0]).toMatchObject({ refunded: 100.5, net: 374.5 });
  });

  it("holds the amount when the processor's answer is lost", async () => {
    await published();
    fetchMock.mockRejectedValue(new Error("timeout"));
    const r = await refundPayment("a", "tf_a_1", 490, "no fit", OWNER, false);
    expect(r.status).toBe("check");
    await expect(refundPayment("a", "tf_a_1", 490, "again", OWNER, false)).rejects.toThrow("Only 0");
    await setRefund("a", r.id, { status: "processed" });
    expect((await getOrder("a"))!.status).toBe("refunded");
  });

  it("reopens the order if the processor later fails the refund", async () => {
    await published();
    fetchMock.mockImplementation(async () => reply({ status: true, data: { id: 7, status: "pending" } }));
    const r = await refundPayment("a", "tf_a_1", 490, "no fit", OWNER, false);
    await applyRefundNotice("a", { paymentRef: "tf_a_1", refundIds: [r.id], amount: 490, status: "failed" });
    expect((await getOrder("a"))!.status).toBe("paid");
  });

  it("records a refund started in the processor's dashboard once", async () => {
    await published();
    for (let i = 0; i < 2; i++) await applyRefundNotice("a", { paymentRef: "tf_a_1", refundIds: ["9"], processorRef: "9", amount: 200, status: "processed" });
    expect((await getOrder("a"))!.refunds).toHaveLength(1);
  });

  it("won't send a test payment's refund with live keys", async () => {
    await order("a", { attempts: [attempt("tf_a_1", { mode: "test" })] });
    fetchMock.mockImplementation(async () => paid());
    await confirmPayment("a", "tf_a_1");
    await expect(refundPayment("a", "tf_a_1", 490, "no fit", OWNER, false)).rejects.toThrow("test payment");
  });
});

describe("staff", () => {
  it("signs people out when they are switched off or get a new password", async () => {
    await addStaff({ name: "Ana", email: "Ana@example.com", role: "researcher", password: "long-password-1" });
    const ana = (await authenticate("ana@example.com", "long-password-1"))!;
    expect(ana.role).toBe("researcher");
    expect(await authenticate("ana@example.com", "wrong")).toBeNull();
    expect(await authenticate("nobody@example.com", "x")).toBeNull();
    const token = await createSession(ana.id);
    expect(await readSession(token)).toMatchObject({ name: "Ana" });
    expect(await readSession(`${token}x`)).toBeNull();
    await changeStaff(ana.id, { password: "long-password-2" });
    expect(await readSession(token)).toBeNull();
    const again = await createSession(ana.id);
    await changeStaff(ana.id, { active: false });
    expect(await readSession(again)).toBeNull();
    expect((await listStaff())[0].password).not.toContain("long-password");
  });

  it("owner signs in with ADMIN_PASSWORD only", async () => {
    expect(await authenticate("", "owner-password")).toEqual(OWNER);
    expect(await authenticate("", "")).toBeNull();
    expect(await authenticate("", "Owner-password")).toBeNull();
    process.env.ADMIN_PASSWORD = " owner-password\n"; // pasted with stray spaces
    expect(await authenticate("", "owner-password")).toEqual(OWNER);
    expect((await readSession(await createSession(OWNER.id)))?.id).toBe(OWNER.id);
    process.env.ADMIN_PASSWORD = "  ";
    expect(await authenticate("", "  ")).toBeNull();
    delete process.env.ADMIN_PASSWORD;
    expect(await authenticate("", "")).toBeNull();
  });
});

describe("reports", () => {
  it("keeps markets, test money and duplicate payments apart", async () => {
    const now = new Date().toISOString();
    const pay = (ref: string, over = {}) => ({ ...attempt(ref), paidAt: now, receiptNo: ref, customerName: "", ...over });
    await order("a", { status: "published", publishedAt: now, createdAt: now, payments: [pay("1"), pay("2")], attribution: { source: "meta" } });
    await order("b", { status: "in_review", createdAt: now, payments: [pay("3", { mode: "test" })] });
    const spend = [{ id: "s", date: rangeFor(1, "").to, market: "ZAR" as const, source: "meta", amount: 100, currency: "EUR" as const }];
    const a = analyse(await listOrders(), {}, spend, rangeFor(30, ""), true);
    expect(a.sold).toBe(1);
    expect(a.markets[0]).toMatchObject({ market: "ZAR", sold: 1, gross: 980, spend: 2000, costPerSale: 2000 });
    expect(a.sources.find((s) => s.source === "meta")).toMatchObject({ sold: 1, spendEur: 100 });
    expect(a.revenue[0].points.reduce((s, p) => s + p.value, 0)).toBe(980);
    expect(analyse(await listOrders(), {}, [], rangeFor(30, ""), false).sold).toBe(1);
  });

  it("small helpers", async () => {
    expect(vatInside(115, 15)).toBe(15);
    expect(toCsv(["a"], [["=1+1"], ['x"y,z'], [-5]])).toBe('\uFEFFa\r\n\'=1+1\r\n"x""y,z"\r\n-5\r\n');
    expect(parseAttribution({ source: "Meta Ads!" }).source).toBe("meta-ads");
    expect(parseAttribution({ referrer: "l.facebook.com" }).source).toBe("facebook");
    expect(parseAttribution(null).source).toBe("direct");
  });

  it("never overwrites a damaged data file", async () => {
    writeFileSync(path.join(process.env.DATA_DIR!, "orders.json"), "{broken");
    await expect(saveOrder({ id: "x" } as Order)).rejects.toThrow();
    await changeSettings(() => ({}));
  });
});
