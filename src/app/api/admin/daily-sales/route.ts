import { currentStaff } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { dailyResponse } from "@/lib/daily-response";
import { dateProblem, recordExport } from "@/lib/invoicing";
import { can } from "@/lib/staff";

/** Excel download for staff. POST because it marks the day as handed over. */
export async function POST(req: Request) {
  const who = await currentStaff();
  if (!who || !can(who, "billing")) return new Response("Your account isn't allowed to download this.", { status: 403 });
  const f = await req.formData();
  const date = String(f.get("date") ?? "");
  const live = f.get("money") !== "test";
  const problem = dateProblem(date);
  // Test sales can be downloaded on the same day, to try things out.
  if (problem && (live || !/^\d{4}-\d{2}-\d{2}$/.test(date))) return new Response(problem, { status: 400 });
  const res = await dailyResponse(date, live, "xlsx");
  if (live) await recordExport(date, who.name);
  await audit(who, `Downloaded ${live ? "" : "test "}sales of ${date} for invoicing`);
  return res;
}
