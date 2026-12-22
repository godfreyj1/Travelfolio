import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alerts } from "./attention";
import { needsCall } from "./calls";
import { cancelPurchase, lastDay, refundDue, rightToCancel } from "./cancel";
import { DEFAULT_FEES } from "./currency";
import { sendConfirmation, sendMissedMail } from "./order-mail";
import { getOrder, saveOrder } from "./store";
import type { Order, Tier } from "./types";

const sent = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: sent }) } }));

const now = new Date("2027-01-10T10:00:00Z");
const check = { origin: "LIS", destination: "ROM", tripType: "single", stops: [{ code: "ROM", nights: 5 }], days: 6, departDate: "2027-03-01", currency: "EUR", budget: 3000, adults: 1, childAges: [], flightPattern: "return" } as unknown as Order["check"];
const order = (tier: Tier, over: Partial<Order> = {}): Order => {
  const amount = tier === "assisted" ? 79 : 29;
  return {
    id: "o1", createdAt: "2027-01-08T09:00:00Z", status: "published", tier, check, bookingRef: "TRV-ABC234", publishedAt: "2027-01-08T10:02:00Z",
    details: { name: "Ana [x](http://evil.example)", email: "ana@example.com" } as Order["details"],
    agreement: { at: "2027-01-08T09:59:00Z", termsVersion: "1", startNow: true, blueprintFee: 29 }, confirmationSentAt: "2027-01-08T10:00:30Z",
    payments: [{ ref: "cs_1", processor: "stripe", mode: "live", tier, amount, currency: "EUR", paidAt: "2027-01-08T10:00:00Z", receiptNo: "TF-2027-00001", customerName: "Ana" }], ...over,
  };
};
const right = (o: Order, at = now) => rightToCancel(o, DEFAULT_FEES, at);

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  for (const [k, v] of Object.entries({ MAIL_HOST: "smtp.example.com", MAIL_USER: "info@example.com", MAIL_PASSWORD: "x", PUBLIC_BASE_URL: "https://travelfolio.example" })) vi.stubEnv(k, v);
  sent.mockReset().mockResolvedValue({});
});

describe("the right to cancel", () => {
  it("ends at delivery only if the confirmation was sent first", () => {
    expect(right(order("blueprint"))).toEqual({ can: false, why: "delivered" });
    for (const confirmationSentAt of [undefined, "2027-01-08T11:00:00Z"]) expect(right(order("blueprint", { confirmationSentAt }))).toMatchObject({ can: true, amount: 29 });
    expect(right(order("blueprint", { agreement: undefined }))).toMatchObject({ can: true, amount: 29 });
    expect(right(order("blueprint", { status: "in_review", publishedAt: undefined }))).toMatchObject({ can: true, amount: 29 });
  });
  it("keeps only the Blueprint's price when Assisted Booking is cancelled before the call is finished", () => {
    expect(right(order("assisted"))).toMatchObject({ can: true, amount: 50, keepsBlueprint: true });
    expect(right(order("assisted", { confirmationSentAt: undefined }))).toMatchObject({ can: true, amount: 79, keepsBlueprint: false });
    expect(right(order("assisted", { call: { log: [], doneAt: "2027-01-09T10:00:00Z" } }))).toEqual({ can: false, why: "delivered" });
  });
  it("lasts 14 days in Portuguese time, and moves from a weekend to Monday", () => {
    expect(lastDay("2027-01-08T10:00:00Z")).toBe("2027-01-22"); // Friday
    expect(lastDay("2027-01-09T10:00:00Z")).toBe("2027-01-25"); // Saturday 23rd
    const o = order("blueprint", { confirmationSentAt: undefined });
    expect(right(o, new Date("2027-01-22T23:30:00Z")).can).toBe(true);
    expect(right(o, new Date("2027-01-23T00:30:00Z"))).toEqual({ can: false, why: "late" });
  });
  it("isn't offered to businesses or after a full refund", () => {
    const open = { confirmationSentAt: undefined };
    expect(right(order("blueprint", { ...open, details: { email: "a@example.com", business: true } as Order["details"] }))).toEqual({ can: false, why: "business" });
    expect(right(order("blueprint", { ...open, refunds: [{ id: "r", paymentRef: "cs_1", amount: 29, currency: "EUR", reason: "", via: "manual", status: "processed", by: "", at: "2027-01-09T00:00:00Z" }] }))).toEqual({ can: false, why: "refunded" });
  });
});

describe("cancelling on the site", () => {
  const fresh = (tier: Tier) => { const at = new Date(Date.now() - 36e5).toISOString(); const o = order(tier); return saveOrder({ ...o, payments: [{ ...o.payments![0], paidAt: at }], confirmationSentAt: at, publishedAt: at }); };

  it("needs the reference and email, records the notice once, and asks staff to refund", async () => {
    await fresh("assisted");
    expect(await cancelPurchase("TRV-ABC234", "other@example.com", "Ana")).toBeNull();
    expect((await cancelPurchase("trv abc234", "ANA@example.com"))?.right).toMatchObject({ can: true, amount: 50 });
    expect((await getOrder("o1"))!.cancellation).toBeUndefined();
    const [a, b] = await Promise.all([1, 2].map(() => cancelPurchase("TRV-ABC234", "ana@example.com", "Ana")));
    expect([a!.already, b!.already].filter(Boolean)).toHaveLength(1);
    const o = (await getOrder("o1"))!;
    expect(o.cancellation).toMatchObject({ name: "Ana", amount: 50, currency: "EUR" });
    expect(needsCall(o)).toBe(false);
    expect(alerts([o]).some((x) => x.text.startsWith("Customer cancelled: refund €50"))).toBe(true);
    const refund = { id: "r", paymentRef: "cs_1", amount: 50, currency: "EUR", reason: "", via: "processor", status: "pending", by: "", at: new Date().toISOString() } as const;
    expect(refundDue({ ...o, refunds: [refund] })).toBeNull();
    expect(refundDue({ ...o, refunds: [{ ...refund, status: "failed" }] })?.left).toBe(50);
  });

  it("emails the notice back, again later if the mail server was down", async () => {
    await fresh("assisted");
    await cancelPurchase("TRV-ABC234", "ana@example.com", "Ana");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    sent.mockRejectedValueOnce(new Error("down"));
    await sendMissedMail();
    expect((await getOrder("o1"))!.cancellation!.acknowledgedAt).toBeUndefined();
    await sendMissedMail();
    await sendMissedMail();
    expect(sent).toHaveBeenCalledTimes(2);
    expect(sent.mock.calls[1][0].text).toMatch(/Cancellation received: .* \(Lisbon time\)\n- Refund: €50/);
    expect((await getOrder("o1"))!.cancellation!.acknowledgedAt).toBeTruthy();
  });
});

describe("the confirmation email", () => {
  it("is sent once, in the customer's language, with the agreement and the full terms", async () => {
    await saveOrder(order("blueprint", { confirmationSentAt: undefined, lang: "pt" }));
    expect((await Promise.all([sendConfirmation("o1"), sendConfirmation("o1")])).filter(Boolean)).toHaveLength(1);
    expect(sent).toHaveBeenCalledTimes(1);
    const m = sent.mock.calls[0][0];
    expect(m.to.address).toBe("ana@example.com");
    for (const s of ["TRV-ABC234", "https://travelfolio.example/pt/order/o1", "https://travelfolio.example/pt/cancel?ref=TRV-ABC234", "direito de livre resolução", "8 de janeiro de 2027 às 10:00 (hora de Lisboa)", "Reclamações e litígios"]) {
      expect(m.text).toContain(s);
      expect(m.html).toContain(s);
    }
    expect(m.html).not.toContain('href="http://evil.example'); // a customer's name can't add links
    expect((await getOrder("o1"))!.confirmationSentAt).toBeTruthy();
  });
  it("waits quietly while email isn't set up", async () => {
    vi.stubEnv("MAIL_PASSWORD", "");
    await saveOrder(order("blueprint", { confirmationSentAt: undefined }));
    expect(await sendConfirmation("o1")).toBe(false);
    expect(sent).not.toHaveBeenCalled();
    expect((await getOrder("o1"))!.confirmationSentAt).toBeUndefined();
  });
});
