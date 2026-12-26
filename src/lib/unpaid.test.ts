import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as askReminder } from "@/app/api/orders/[id]/reminder/route";
import { POST as stop } from "@/app/api/stop-reminders/route";
import { analyse } from "./analytics";
import { today } from "./dates";
import { addressCode } from "./no-reminders";
import { defaultDetails } from "./pipeline";
import { getOrder, listOrders, saveOrder } from "./store";
import { readTraffic } from "./traffic";
import { addDays, normalizeCheck } from "./trip";
import type { Order, PaymentAttempt } from "./types";
import { deleteExpired, sendReminders } from "./unpaid";

const sent = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: sent }) } }));

const check = normalizeCheck({
  origin: "LIS", destination: "ROM", tripType: "single", stops: [], flightPattern: "return", extras: { insurance: false, dailySpend: false, seats: false }, departDate: addDays(today(), 60), days: 6, flexDays: 0,
  cabin: "economy", adults: 1, childAges: [], rooms: 1, budget: 60000, currency: "EUR", hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday",
});
const ago = (hours: number) => new Date(Date.now() - hours * 36e5).toISOString();
const trip = (id: string, hours: number, over: Partial<Order> = {}) => saveOrder({ id, createdAt: ago(hours), status: "preview", tier: "blueprint", check, ...over });
const attempt = (over: Partial<PaymentAttempt> = {}): PaymentAttempt => ({ ref: "cs_1", processor: "stripe", mode: "live", tier: "blueprint", amount: 33, currency: "EUR", startedAt: ago(71), ...over });
const started = (hours: number, over: Partial<PaymentAttempt> = {}) => trip("o1", hours, { status: "awaiting_payment", details: { ...defaultDetails(check), name: "Ana", email: "ana@example.com" }, attempts: [attempt(over)] });
/** What Stripe answers about the checkout. */
const stripe = (session: object, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(session, { status })));
const reminder = { email: "ana@example.com", askedAt: ago(30) };
const post = (route: (r: Request, c: never) => Promise<Response>, body: object, id = "o1") =>
  route(new Request("https://travelfolio.example/api", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) } as never);

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  for (const [k, v] of Object.entries({ MAIL_HOST: "smtp.example.com", MAIL_USER: "info@example.com", MAIL_PASSWORD: "x", PUBLIC_BASE_URL: "https://travelfolio.example", STRIPE_SECRET_KEY: "sk_live_x", ANTHROPIC_API_KEY: "", DUFFEL_ACCESS_TOKEN: "", NUITEE_API_KEY: "" })) vi.stubEnv(k, v);
  sent.mockReset().mockResolvedValue({});
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  stripe({ error: { message: "not expected" } }, 500);
});

describe("deleting unpaid trips", () => {
  it("removes only unpaid trips older than 72 hours, and keeps the totals", async () => {
    await trip("old", 73);
    await trip("new", 71);
    for (const status of ["paid", "published", "refunded", "needs_choice"] as const) await trip(status, 900, { status });
    await trip("cancelled", 900, { cancellation: { at: ago(1), name: "Ana", amount: 1, currency: "EUR" } });
    const count = async () => analyse(await listOrders(), await readTraffic(), [], { from: "2020-01-01", to: "2099-01-01" }, true).funnel[2];
    const before = await count();
    expect(await deleteExpired()).toBe(1);
    expect((await listOrders()).map((o) => o.id).sort()).toEqual(["cancelled", "needs_choice", "new", "paid", "published", "refunded"]);
    expect(await count()).toEqual(before);
  });
  it.each([
    ["still open", { status: "open", payment_status: "unpaid" }],
    ["waiting for a delayed payment", { status: "complete", payment_status: "unpaid", payment_intent: { status: "processing" } }],
    ["paid for another amount", { status: "complete", payment_status: "paid", amount_total: 1 }],
  ])("keeps a trip whose checkout is %s", async (_, session) => {
    await started(100);
    stripe(session);
    expect(await deleteExpired()).toBe(0);
    expect(await getOrder("o1")).not.toBeNull();
  });
  it("keeps a trip when Stripe can't be reached or doesn't know a live checkout", async () => {
    await started(100);
    expect(await deleteExpired()).toBe(0);
    stripe({ error: { message: "No such checkout" } }, 404);
    expect(await deleteExpired()).toBe(0);
  });
  it.each([
    ["expired", { status: "expired", payment_status: "unpaid" }, {}, 200],
    ["ended in a failed payment", { status: "complete", payment_status: "unpaid", payment_intent: { status: "requires_payment_method" } }, {}, 200],
    ["was a test and is unknown to the live keys", { error: { message: "No such checkout" } }, { mode: "test" as const }, 404],
  ])("deletes a trip whose checkout %s", async (_, session, over, status) => {
    await started(100, over);
    stripe(session, status);
    expect(await deleteExpired()).toBe(1);
  });
  it("records a payment we were never told about instead of deleting the trip", async () => {
    await started(100);
    stripe({ status: "complete", payment_status: "paid", client_reference_id: "o1", amount_total: 3300, currency: "eur" });
    expect(await deleteExpired()).toBe(0);
    expect((await getOrder("o1"))!.payments).toHaveLength(1);
  });
  it("keeps a trip when a new checkout starts while Stripe is being asked", async () => {
    await started(100);
    vi.stubGlobal("fetch", vi.fn(async () => {
      await started(100).then((o) => saveOrder({ ...o, attempts: [...o.attempts!, attempt({ ref: "cs_2" })] }));
      return Response.json({ status: "expired", payment_status: "unpaid" });
    }));
    expect(await deleteExpired()).toBe(0);
    expect((await getOrder("o1"))!.attempts).toHaveLength(2);
  });
});

describe("the reminder", () => {
  it("goes once, after 24 hours, only to people who asked, with a way to stop", async () => {
    await trip("early", 23, { reminder });
    await trip("never-asked", 30, { details: { ...defaultDetails(check), email: "rui@example.com" } });
    await trip("o1", 25, { reminder });
    expect([await sendReminders(), await sendReminders()]).toEqual([1, 0]);
    expect(sent).toHaveBeenCalledTimes(1);
    const mail = sent.mock.calls[0][0];
    expect(mail.to.address).toBe("ana@example.com");
    expect(mail.text).toContain("https://travelfolio.example/order/o1");
    expect(mail.text).toContain(`https://travelfolio.example/stop-reminders?k=${addressCode("ana@example.com")}`);
  });
  it("doesn't go to someone who paid, whose payment is on its way, or whose trip is over", async () => {
    await trip("paid", 30, { status: "published", reminder });
    await trip("gone", 73, { reminder });
    await started(30).then((o) => saveOrder({ ...o, reminder }));
    stripe({ status: "complete", payment_status: "unpaid", payment_intent: { status: "processing" } });
    expect(await sendReminders()).toBe(0);
  });
  it("stops for good from the link in the email, in any spelling of the address", async () => {
    await trip("o1", 25, { reminder: { ...reminder, email: "Ana@Example.com" } });
    expect((await post(stop, { k: addressCode("ana@example.com") })).status).toBe(200);
    expect((await post(stop, { k: "ana@example.com" })).status).toBe(400);
    expect(await sendReminders()).toBe(0);
  });
  it("can't be used to flood one address", async () => {
    for (let i = 0; i < 8; i++) await trip(`t${i}`, 25, { reminder });
    expect([await sendReminders(), await sendReminders()]).toEqual([3, 0]);
  });
  it("can be asked for in the first 24 hours of an unpaid trip", async () => {
    await trip("o1", 1);
    expect((await post(askReminder, { email: "nope" })).status).toBe(400);
    expect((await post(askReminder, { email: "ana@example.com" })).status).toBe(200);
    expect((await getOrder("o1"))!.reminder!.email).toBe("ana@example.com");
    await trip("late", 25);
    await trip("bought", 1, { status: "published" });
    expect([(await post(askReminder, { email: "ana@example.com" }, "late")).status, (await post(askReminder, { email: "ana@example.com" }, "bought")).status]).toEqual([409, 409]);
  });
});
