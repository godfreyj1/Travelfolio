import { tidyCalls } from "@/lib/calls";
import { dailyResponse } from "@/lib/daily-response";
import { apiAllowed, dateProblem, invoicingToday, recordExport } from "@/lib/invoicing";
import { allow, visitorKey } from "@/lib/ratelimit";
import { getSettings } from "@/lib/settings";
import { mutateOrders } from "@/lib/store";
import { addDays } from "@/lib/trip";
import { tidyPlaces } from "@/lib/vat";

/** One finished day's sales and refunds for the invoicing system. Yesterday unless ?date= says otherwise. See docs/INVOICING-API.md. */
export async function GET(req: Request) {
  if (!apiAllowed(req)) {
    return allow(`api:${visitorKey(req)}`, 20, 15 * 60_000) ? Response.json({ error: "Missing or wrong API key" }, { status: 401 }) : Response.json({ error: "Too many tries" }, { status: 429 });
  }
  const q = new URL(req.url).searchParams;
  const date = q.get("date") ?? addDays(invoicingToday(), -1);
  const problem = dateProblem(date);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const live = q.get("test") !== "1";
  const res = await dailyResponse(date, live, q.get("format") === "xlsx" ? "xlsx" : "json");
  if (live) await recordExport(date, "Invoicing connection");
  const { vat } = await getSettings();
  // Runs nightly, so old personal data goes even without new sales.
  await mutateOrders((all) => { tidyPlaces(all, vat.keepYears); tidyCalls(all); });
  return res;
}
