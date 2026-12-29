import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { revertChange, runChange, type ChangeAnswer } from "@/lib/change";
import { asLang } from "@/lib/i18n";
import { allow } from "@/lib/ratelimit";

export const maxDuration = 300;

const PROBLEM: Record<Exclude<ChangeAnswer, "done">, [number, string]> = {
  closed: [409, "The free change was already used, or the 48 hours are over. Refresh the page."],
  invalid: [400, "Choose another level, or a date up to 3 days from your current one."],
  no_fit: [422, "We couldn't build that change within your budget and wishes. Your plan stays as it is, and your free change isn't used up."],
  failed: [502, "We couldn't build the new plan just now. Your plan stays as it is, and your free change isn't used up. Try again in a few minutes."],
};

/** The one free change to a delivered Blueprint, and the way back to the first plan. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/change">) {
  const { id } = await ctx.params;
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  if (!allow(`change:${id}`, 8, 60 * 60_000)) return Response.json({ error: say("Too many tries. Please wait an hour, or write to us.") }, { status: 429 });
  const answer = body?.revert === true ? ((await revertChange(id)) ? "done" : "closed")
    : typeof body?.departDate === "string" ? await runChange(id, { departDate: body.departDate })
    : await runChange(id, { hotelStars: Number(body?.hotelStars) });
  if (answer === "done") return Response.json({ ok: true });
  const [status, text] = PROBLEM[answer];
  return Response.json({ error: say(text) }, { status });
}
