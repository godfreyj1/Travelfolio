import { z } from "zod";
import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { allow, visitorKey } from "@/lib/ratelimit";
import { getOrder, updateOrder } from "@/lib/store";
import { canAskReminder } from "@/lib/unpaid";

/** The visitor asks for one email reminder about a trip they haven't bought. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/reminder">) {
  const { id } = await ctx.params;
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  if (!allow(`reminder:${visitorKey(req)}`, 10, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  const order = await getOrder(id);
  if (!order || !canAskReminder(order)) return Response.json({ error: say("We can't set a reminder for this trip any more.") }, { status: 409 });
  const email = z.string().trim().email().max(200).safeParse(body?.email);
  if (!email.success) return Response.json({ error: say("Enter a valid email address.") }, { status: 400 });
  await updateOrder(id, (o) => (canAskReminder(o) ? { reminder: { email: email.data, askedAt: new Date().toISOString() } } : {}));
  return Response.json({ ok: true });
}
