import { after } from "next/server";
import { bookClaimed, claimFlight, flightPath, getFlight } from "@/lib/flight-booking";
import { seeOther } from "@/lib/http";
import { href } from "@/lib/i18n";
import { ProcessorError } from "@/lib/payments";

export const maxDuration = 300; // airlines can take two minutes

/** Where Stripe sends the customer after checkout. Stripe's own notice does the same if they never come back. */
export async function GET(req: Request, ctx: RouteContext<"/api/flights/[key]/return">) {
  const { key } = await ctx.params;
  const b = await getFlight(key);
  if (!b) return new Response("Not found", { status: 404 });
  const page = href(b.lang, flightPath(b));
  try {
    const r = await claimFlight(key, new URL(req.url).searchParams.get("session_id") ?? "");
    if (r === "claimed") after(() => bookClaimed(key).catch((e) => console.error("[flights]", b.ref, e)));
    return seeOther(r === "unpaid" || r === "freed" ? `${page}?payment=${r}` : page);
  } catch (e) {
    console.error("[flights] payment check", b.ref, e);
    return seeOther(`${page}?payment=${e instanceof ProcessorError ? "unpaid" : "checking"}`);
  }
}
