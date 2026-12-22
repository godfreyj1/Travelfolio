import { currentStaff } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { ledger } from "@/lib/billing";
import { listCustomers } from "@/lib/customers";
import { toCsv } from "@/lib/csv";
import { dayOf, today } from "@/lib/dates";
import { can, type Permission } from "@/lib/staff";
import { listOrders } from "@/lib/store";
import { tripTitle } from "@/lib/trip";
import { TREATMENT, vatOf } from "@/lib/vat";

const NEEDS: Record<string, Permission> = { payments: "billing", orders: "billing", customer: "manage" };

const download = (body: string, name: string, type: string) =>
  new Response(body, { headers: { "Content-Type": `${type}; charset=utf-8`, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });

export async function GET(req: Request, ctx: RouteContext<"/api/admin/export/[kind]">) {
  const { kind } = await ctx.params;
  const who = await currentStaff();
  if (!Object.hasOwn(NEEDS, kind)) return new Response("Not found", { status: 404 });
  if (!can(who, NEEDS[kind])) return new Response("Your account isn't allowed to download this.", { status: 403 });
  const q = new URL(req.url).searchParams;

  if (kind === "customer") {
    const c = (await listCustomers()).find((x) => x.id === q.get("id"));
    if (!c) return new Response("Not found", { status: 404 });
    await audit(who!, "Downloaded a customer's data");
    // Internal working notes are left out; everything else is as stored.
    const orders = c.orders.map((o) => ({ ...o, reviewerNotes: undefined, assignedTo: undefined }));
    return download(JSON.stringify({ name: c.name, email: c.email, orders }, null, 2), `customer-${c.id}.json`, "application/json");
  }

  const orders = await listOrders();
  await audit(who!, `Downloaded ${kind} as a spreadsheet`);
  if (kind === "orders") {
    return download(toCsv(
      ["Order", "Booking reference", "Created", "Status", "Trip", "Departs", "Days", "Market", "Budget", "Product", "Fee", "Customer", "Email", "Source", "Campaign", "Published"],
      orders.map((o) => [o.id, o.bookingRef, o.createdAt, o.status, tripTitle(o.check), o.check.departDate, o.check.days, o.check.currency, o.check.budget, o.tier, o.fee?.amount, o.details?.name, o.details?.email, o.attribution?.source, o.attribution?.campaign, o.publishedAt]),
    ), `travelfolio-orders-${today()}.csv`, "text/csv");
  }
  const live = q.get("money") !== "test";
  const month = q.get("month") ?? "";
  const rows = ledger(orders).filter((r) => (r.mode === "live") === live && dayOf(r.paidAt).startsWith(month));
  return download(toCsv(
    ["Proof of payment", "Paid", "Booking reference", "Order", "Customer", "Product", "Processor", "Type", "Reference", "Currency", "Amount", "VAT rate %", "VAT treatment", "Customer country", "Refunded", "Processor fee", "Kept"],
    rows.map((r) => [r.receiptNo, r.paidAt, r.bookingRef, r.orderId, r.customerName, r.tier, r.processor, r.mode, r.ref, r.currency, r.amount, vatOf(r)?.rate ?? r.seller?.vatRate, vatOf(r) && TREATMENT[vatOf(r)!.treatment], vatOf(r)?.country, r.refunded, r.processorFee, r.net]),
  ), `travelfolio-payments-${month || "all"}${live ? "" : "-test"}.csv`, "text/csv");
}
