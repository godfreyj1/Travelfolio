import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { strFromU8, unzipSync } from "fflate";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/sales/daily/route";
import { POST } from "@/app/api/v1/sales/numbers/route";
import { recordPayment, refundPayment } from "./billing";
import { eraseCustomer, customerId } from "./customers";
import { workbook } from "./daily-response";
import { closeRequest, dailySales, dateProblem, daysWaiting, readExports, requestInvoice, saveNumbers } from "./invoicing";
import { changeSettings } from "./settings";
import { OWNER } from "./staff";
import { getOrder, listOrders, saveOrder, updateOrder } from "./store";
import type { BlueprintDetails, Order, PaymentMode } from "./types";

const KEY = "k".repeat(40);
const at = (iso: string) => vi.setSystemTime(new Date(iso));

async function sale(id: string, paidAt?: string, mode: PaymentMode = "live") {
  await saveOrder({ id, createdAt: "2027-01-01T09:00:00Z", status: "awaiting_payment", tier: "blueprint", details: { name: "Thandi", email: `${id}@example.com` } as BlueprintDetails } as Order);
  await recordPayment(id, { ref: `ref_${id}`, processor: "stripe", mode, tier: "blueprint", amount: 49, currency: "EUR", startedAt: "2027-01-01T10:00:00Z" }, { paidAt });
  const o = (await getOrder(id))!;
  return { ref: o.bookingRef!, saleId: o.payments![0].receiptNo };
}
const day = async (d: string) => dailySales(await listOrders(), d, true);
const get = (q: string, key = KEY) => GET(new Request(`http://x/api?${q}`, { headers: { authorization: `Bearer ${key}` } }));

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  process.env.INVOICING_API_KEY = KEY;
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-10T12:00:00Z");
});
afterEach(() => vi.useRealTimers());

it("puts a late payment notice in the day we learned of it, so a finished day never changes", async () => {
  await sale("a");
  at("2027-01-11T08:00:00Z");
  const before = await day("2027-01-10");
  await sale("b", "2027-01-10T23:50:00Z");
  expect(await day("2027-01-10")).toEqual(before);
  expect((await day("2027-01-11")).sales).toMatchObject([{ bookingReference: expect.any(String), paidOn: "2027-01-10" }]);
});

it("puts refunds in the day they were confirmed, linked to the sale", async () => {
  await changeSettings((s) => ({ vat: { ...s.vat, EUR: { number: "PT1", rate: 23 } } }));
  const { saleId } = await sale("a");
  at("2027-01-12T12:00:00Z");
  await refundPayment("a", "ref_a", 24.5, "goodwill", OWNER, true);
  expect((await day("2027-01-10")).sales).toMatchObject([{ id: saleId, total: 49, net: 39.84, vat: 9.16 }]);
  expect((await day("2027-01-10")).refunds).toEqual([]);
  expect((await day("2027-01-12")).refunds).toMatchObject([{ saleId, total: 24.5, vatRate: 23 }]);
});

it("uses Portuguese days, including summer time, and only hands over finished ones", async () => {
  at("2027-07-10T23:30:00Z"); // already the 11th in Lisbon
  await sale("a");
  expect((await day("2027-07-11")).sales).toHaveLength(1);
  expect(dateProblem("2027-07-10")).toBeNull();
  expect(dateProblem("2027-07-11")).toMatch("hasn't ended");
  expect(dateProblem("2027-02-30")).toMatch("Use a date");
});

it("API needs the key, defaults to yesterday and records the hand-over", async () => {
  await sale("a");
  await sale("t", undefined, "test");
  at("2027-01-11T01:00:00Z");
  expect((await get("", "wrong")).status).toBe(401);
  expect(daysWaiting(await listOrders(), await readExports())).toEqual(["2027-01-10"]);
  expect((await get("test=1")).status).toBe(200);
  expect(await readExports()).toEqual({});
  const body = await (await get("")).json();
  expect(body).toMatchObject({ date: "2027-01-10", test: false, sales: [{ customerEmail: "a@example.com" }] });
  expect(daysWaiting(await listOrders(), await readExports())).toEqual([]);
  expect((await get("date=2027-01-11")).status).toBe(400);
  process.env.INVOICING_API_KEY = "";
  expect((await get("", "")).status).toBe(401);
});

it("takes invoice and credit note numbers back, item by item", async () => {
  const a = await sale("a");
  const b = await sale("b");
  const r = await refundPayment("a", "ref_a", 10, "goodwill", OWNER, true);
  const res = await POST(new Request("http://x/", { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ items: [
    { id: a.saleId, number: "FT 1" }, { id: r.id, number: "NC 1" }, { id: b.saleId, number: "ft 1" }, { id: "nope", number: "FT 9" }] }) }));
  expect(await res.json()).toMatchObject({ saved: 2, errors: [{ id: b.saleId }, { id: "nope" }] });
  expect(await getOrder("a")).toMatchObject({ payments: [{ invoiceNo: "FT 1" }], refunds: [{ creditNoteNo: "NC 1" }] });
  expect((await saveNumbers([{ id: a.saleId, number: "FT 1" }]))[0].error).toBeUndefined();
});

it("customer requests need the right email, and late billing details never alter a finished day", async () => {
  const { ref, saleId } = await sale("a");
  expect(await requestInvoice(ref, "b@example.com", {})).toBeNull();
  expect(await requestInvoice(` ${ref.toLowerCase().replace("-", " ")}`, "A@example.com", { name: "Same Day Ltd" })).toBe("a");
  at("2027-01-11T12:00:00Z");
  const before = await day("2027-01-10");
  expect(before.sales[0].customerName).toBe("Same Day Ltd");
  await requestInvoice(ref, "a@example.com", { taxNumber: "123" });
  expect(await day("2027-01-10")).toEqual(before);
  expect((await getOrder("a"))!.invoiceRequest!.changes).toEqual({ taxNumber: "123" });
  await expect(closeRequest("a", "sent")).rejects.toThrow("number first");
  await saveNumbers([{ id: saleId, number: "FT 1" }]);
  await closeRequest("a", "sent");
});

it("won't erase a customer before their sale is handed over", async () => {
  await sale("a");
  await updateOrder("a", { status: "published" });
  await expect(eraseCustomer(customerId("a@example.com"))).rejects.toThrow("handed over");
  at("2027-01-11T12:00:00Z");
  await get("");
  expect(await eraseCustomer(customerId("a@example.com"))).toBe(1);
});

it("writes a workbook with escaped text and real numbers", async () => {
  await sale("a");
  await requestInvoice((await getOrder("a"))!.bookingRef!, "a@example.com", { name: '=1+1 <"&' });
  const sheet = strFromU8(unzipSync(workbook(await day("2027-01-10")))["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain("=1+1 &lt;&quot;&amp;");
  expect(sheet).toContain("<v>49</v>");
  expect(sheet).not.toContain("<f>");
});
