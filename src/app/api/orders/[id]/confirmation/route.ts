import { z } from "zod";
import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { correctEmail, isHeld } from "@/lib/order-mail";
import { allow } from "@/lib/ratelimit";
import { getOrder } from "@/lib/store";

/** Sends the purchase confirmation again, to a corrected address if needed. That opens a Blueprint that was held for it. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/confirmation">) {
  const { id } = await ctx.params;
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  const order = await getOrder(id);
  if (!order) return Response.json({ error: say("Order not found") }, { status: 404 });
  if (!isHeld(order)) return Response.json({ ok: true }); // sent in the meantime
  const email = z.string().trim().email().max(200).safeParse(body?.email);
  if (!email.success) return Response.json({ error: say("Enter a valid email address.") }, { status: 400 });
  if (!allow(`confirm:${id}`, 6, 60 * 60_000)) return Response.json({ error: say("Too many tries. Please wait an hour, or write to us.") }, { status: 429 });
  await correctEmail(id, email.data);
  const now = await getOrder(id);
  if (now && isHeld(now)) return Response.json({ error: say("We still couldn't send it. Check the address, or try again in a few minutes.") }, { status: 502 });
  return Response.json({ ok: true });
}
