import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, expect, it } from "vitest";
import { recordPayment, refundPayment } from "./billing";
import { EXPORT_COLUMNS, exportRow, invoiceRows, recordInvoice, requestInvoice, takeForExport } from "./invoicing";
import { changeSettings } from "./settings";
import { OWNER } from "./staff";
import { getOrder, listOrders, saveOrder } from "./store";
import type { Order } from "./types";

const billing = { name: "Nkosi Travel Ltd", taxNumber: "123", address: "1 Main Rd", country: "South Africa", note: "" };

async function sale(id: string, email = "t@example.com") {
  await saveOrder({ id, createdAt: "2026-12-01T09:00:00Z", status: "awaiting_payment", tier: "blueprint", details: { name: "Thandi", email } } as Order);
  await recordPayment(id, { ref: `ref_${id}`, processor: "stripe", mode: "live", tier: "blueprint", amount: 49, currency: "EUR", startedAt: "2026-12-01T10:00:00Z" }, {});
  return (await getOrder(id))!.bookingRef!;
}

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
});

it("needs the right reference and email, and forgives how the reference is typed", async () => {
  const ref = await sale("a");
  expect(ref).toMatch(/^TRV-[2-9A-Z]{6}$/);
  expect((await requestInvoice(ref, "other@example.com", billing)).outcome).toBe("not_found");
  expect((await requestInvoice("TRV-000000", "t@example.com", billing)).outcome).toBe("not_found");
  expect((await requestInvoice("a", "t@example.com", billing)).outcome).toBe("not_found");
  expect((await requestInvoice(` ${ref.toLowerCase().replace("-", " ")} `, "T@Example.com", billing)).outcome).toBe("ok");
});

it("hands each sale over once and blocks changes after that", async () => {
  await changeSettings((s) => ({ vat: { ...s.vat, EUR: { number: "PT1", rate: 23 } } }));
  const ref = await sale("a");
  await sale("b", "b@example.com");
  await requestInvoice(ref, "t@example.com", billing);
  const both = await Promise.all([takeForExport("requests", true, false), takeForExport("requests", true, false)]);
  expect(both.map((r) => r.length).sort()).toEqual([0, 1]);
  const row = exportRow(both.flat()[0], () => "2026-12-01", "Blueprint");
  expect(row).toHaveLength(EXPORT_COLUMNS.length);
  const get = (c: string) => row[EXPORT_COLUMNS.indexOf(c)];
  expect([get("Invoice name"), get("Amount paid (VAT included)"), get("Amount before VAT"), get("VAT amount")]).toEqual(["Nkosi Travel Ltd", 49, 39.84, 9.16]);
  expect((await requestInvoice(ref, "t@example.com", billing)).outcome).toBe("in_progress");
  expect(await takeForExport("sales", true, false)).toHaveLength(1);
  expect(await takeForExport("sales", true, true)).toHaveLength(2);
});

it("asks for a fresh hand-over when details arrive after the sale was downloaded", async () => {
  const ref = await sale("a");
  await takeForExport("sales", true, false);
  expect((await requestInvoice(ref, "t@example.com", billing)).outcome).toBe("ok");
  expect(await takeForExport("requests", true, false)).toMatchObject([{ sentBefore: true }]);
});

it("tracks issued numbers and refuses to reuse one", async () => {
  const ref = await sale("a");
  await sale("b", "b@example.com");
  await recordInvoice("a", "FT 2026/1");
  await expect(recordInvoice("b", "ft 2026/1")).rejects.toThrow("already recorded");
  expect((await requestInvoice(ref, "t@example.com", billing)).outcome).toBe("issued");
  expect(invoiceRows(await listOrders(), "sales", true).map((r) => r.order.id)).toEqual(["b"]);
});

it("doesn't invoice a booking that was fully refunded", async () => {
  const ref = await sale("a");
  await refundPayment("a", "ref_a", 49, "no fit", OWNER, true);
  expect((await requestInvoice(ref, "t@example.com", billing)).outcome).toBe("refunded");
});
