import { currentStaff } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { dayOf, today } from "@/lib/dates";
import { EXPORT_COLUMNS, exportRow, takeForExport } from "@/lib/invoicing";
import { tierName } from "@/lib/payments";
import { can } from "@/lib/staff";

/** Downloads sales for the invoicing system and marks them as handed over. POST because it changes them. */
export async function POST(req: Request) {
  const who = await currentStaff();
  if (!who || !can(who, "billing")) return new Response("Your account isn't allowed to download this.", { status: 403 });
  const f = await req.formData();
  const view = f.get("view") === "sales" ? "sales" : "requests";
  const live = f.get("money") !== "test";
  const rows = await takeForExport(view, live, f.get("again") === "on");
  await audit(who, `Downloaded ${rows.length} ${live ? "" : "test "}payment${rows.length === 1 ? "" : "s"} for the invoicing system`);
  const body = toCsv(EXPORT_COLUMNS, rows.map((r) => exportRow(r, dayOf, tierName(r.payment.tier))));
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="travelfolio-invoicing-${view}-${today()}${live ? "" : "-test"}.csv"`, "Cache-Control": "no-store" },
  });
}
