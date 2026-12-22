import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { agentPlaceOk } from "./admin";
import { callLists, giveBack, logCall, looksLikeCard, openCall, takeCall, tidyCalls } from "./calls";
import { can, OWNER, type Permission, type StaffMember } from "./staff";
import { getOrder, mutateOrders, saveOrder } from "./store";
import type { Order } from "./types";

const ann: StaffMember = { id: "a", name: "Ann", role: "agent" };
const ben: StaffMember = { id: "b", name: "Ben", role: "agent" };
const save = (id: string, more: Partial<Order> = {}) => saveOrder({
  id, bookingRef: `TRV-${id}`, createdAt: "2027-01-01T09:00:00Z", publishedAt: "2027-01-02T09:00:00Z", status: "published", tier: "assisted",
  check: { tripType: "single", origin: "LIS", destination: "ROM", stops: [], departDate: "2027-05-01", days: 5, currency: "EUR" },
  details: { name: "Marta", email: "marta@example.com", phone: "+351 912 345 678", country: "PT" },
  payments: [{ ref: id, processor: "stripe", mode: "live", tier: "assisted", amount: 79, currency: "EUR", paidAt: "2027-01-01T10:00:00Z", receiptNo: id, customerName: "Marta" }], ...more,
} as Order);

beforeEach(() => { process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-")); });
afterEach(() => vi.unstubAllEnvs());

it("gives agents assisted bookings and nothing else", () => {
  const all: Permission[] = ["orders", "review", "customers", "billing", "analytics", "manage", "calls"];
  expect(all.filter((p) => can(ann, p))).toEqual(["calls"]);
});

it("lists only paid, ready assisted bookings, without personal details", async () => {
  await save("ok");
  await save("plain", { tier: "blueprint" });
  await save("refunded", { status: "refunded" });
  await save("early", { status: "in_review" });
  await save("unpaid", { payments: [], status: "published" });
  const l = await callLists(ann);
  expect(l.waiting.map((r) => r.ref)).toEqual(["TRV-ok"]);
  expect(l.notReady).toBe(1);
  expect(JSON.stringify(l)).not.toMatch(/Marta|912/);
});

it("opens a booking only for the agent who has it, until it's finished", async () => {
  await save("x");
  expect(await openCall("TRV-x", ann)).toBeNull();
  await takeCall("TRV-x", ann);
  await expect(takeCall("TRV-x", ben)).rejects.toThrow("Someone else");
  expect(await openCall("TRV-x", ben)).toBeNull();
  await expect(logCall("TRV-x", ben, "done", "hello")).rejects.toThrow("isn't yours");
  expect((await openCall("TRV-x", ann))?.details?.phone).toBeTruthy();
  await giveBack("TRV-x", ann);
  expect(await openCall("TRV-x", ann)).toBeNull();
  await takeCall("TRV-x", ben);
  await logCall("TRV-x", ben, "done", "All booked");
  expect(await openCall("TRV-x", ben)).toBeNull();
  expect(await openCall("TRV-x", OWNER)).toBeNull();
  expect((await callLists(ben)).finished).toHaveLength(1);
  expect((await callLists(ann)).finished).toHaveLength(0);
});

it("refuses card numbers in notes but allows ordinary references", async () => {
  expect(["4084 0840 8408 4081", "card 4084-0840-8408-4081", "408408408408"].every(looksLikeCard)).toBe(true);
  expect(["Booked 14 May, ref 8841223", "Called 09:15 and 16:40", "Paid €1 240 on 2027-05-14"].some(looksLikeCard)).toBe(false);
});

it("keeps call centre accounts to the call centre's network when that's set", () => {
  expect(agentPlaceOk(ann, "1.2.3.4")).toBe(true);
  vi.stubEnv("CALL_CENTRE_IPS", "196.25.1.1, 196.25.1.2");
  expect([agentPlaceOk(ann, "1.2.3.4"), agentPlaceOk(ann, "196.25.1.2"), agentPlaceOk(OWNER, "1.2.3.4")]).toEqual([false, true, true]);
});

it("deletes the phone number and notes 180 days after finishing", async () => {
  await save("x");
  await takeCall("TRV-x", ann);
  await logCall("TRV-x", ann, "done", "All booked");
  await mutateOrders((all) => tidyCalls(all, new Date(Date.now() + 179 * 864e5)));
  expect((await getOrder("x"))!.details!.phone).toBeTruthy();
  await mutateOrders((all) => tidyCalls(all, new Date(Date.now() + 181 * 864e5)));
  expect(await getOrder("x")).toMatchObject({ call: { log: [{ note: "", outcome: "done" }] } });
  expect((await getOrder("x"))!.details!.phone).toBeUndefined();
});
