import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { allow } from "@/lib/ratelimit";
import { runRecheck } from "@/lib/recheck";

export const maxDuration = 60;

/** The one free price recheck, within 48 hours of delivery. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/recheck">) {
  const { id } = await ctx.params;
  const say = sayer(asLang((await bodyJson(req))?.lang));
  if (!allow(`recheck:${id}`, 6, 60 * 60_000)) return Response.json({ error: say("Too many tries. Please wait an hour, or write to us.") }, { status: 429 });
  const answer = await runRecheck(id);
  if (answer === "closed") return Response.json({ error: say("The free recheck was already used, or the 48 hours are over. Refresh the page.") }, { status: 409 });
  if (answer === "failed") return Response.json({ error: say("We couldn't reach our suppliers. Your free recheck isn't used up: try again in a few minutes.") }, { status: 502 });
  return Response.json({ ok: true });
}
