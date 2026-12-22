import { dailySales, type DailySales, type RefundLine, type SaleLine } from "./invoicing";
import { listOrders } from "./store";
import { toXlsx } from "./xlsx";

const SALES: Array<[keyof SaleLine, string]> = [
  ["id", "Sale ID"], ["bookingReference", "Booking reference"], ["paidOn", "Paid on"], ["description", "Description"], ["quantity", "Quantity"], ["currency", "Currency"],
  ["total", "Total (VAT included)"], ["vatRate", "VAT rate %"], ["net", "Amount before VAT"], ["vat", "VAT amount"], ["customerName", "Customer name"], ["customerEmail", "Customer email"],
  ["customerTaxNumber", "Customer tax number"], ["customerAddress", "Customer address"], ["customerCountry", "Customer country"], ["paymentCompany", "Payment company"], ["paymentReference", "Payment reference"],
];
const REFUNDS: Array<[keyof RefundLine, string]> = [
  ["id", "Refund ID"], ["saleId", "Sale ID"], ["bookingReference", "Booking reference"], ["refundedOn", "Refunded on"], ["currency", "Currency"],
  ["total", "Total (VAT included)"], ["vatRate", "VAT rate %"], ["net", "Amount before VAT"], ["vat", "VAT amount"], ["reason", "Reason"],
];

export const workbook = (d: DailySales) => toXlsx([
  { name: "Sales", head: SALES.map(([, h]) => h), rows: d.sales.map((s) => SALES.map(([k]) => s[k])) },
  { name: "Refunds", head: REFUNDS.map(([, h]) => h), rows: d.refunds.map((r) => REFUNDS.map(([k]) => r[k])) },
]);

/** One day's sales as Excel or JSON. The caller has already checked access and the date. */
export async function dailyResponse(date: string, live: boolean, format: "xlsx" | "json"): Promise<Response> {
  const day = dailySales(await listOrders(), date, live);
  if (format === "json") return Response.json(day, { headers: { "Cache-Control": "no-store" } });
  return new Response(workbook(day), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="travelfolio-sales-${date}${live ? "" : "-test"}.xlsx"`, "Cache-Control": "no-store",
    },
  });
}
