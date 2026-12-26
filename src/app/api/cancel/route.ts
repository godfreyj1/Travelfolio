import { after } from "next/server";
import { z } from "zod";
import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { cancelPurchase } from "@/lib/cancel";
import { asLang } from "@/lib/i18n";
import { sendCancelNotice } from "@/lib/order-mail";
import { allow, visitorKey } from "@/lib/ratelimit";

const Schema = z.object({
  ref: z.string("Enter your booking reference").trim().min(1, "Enter your booking reference").max(40),
  email: z.string().trim().email("Enter the email address you booked with"),
  name: z.string("Enter your full name").trim().min(1, "Enter your full name").max(120),
  confirm: z.boolean().default(false),
});

/** Without `confirm`: what cancelling would mean. With it: records the notice and emails a receipt. */
export async function POST(req: Request) {
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  if (!allow(`cancel:${visitorKey(req)}`, 20, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: say(parsed.error.issues[0]?.message ?? "Check the form.") }, { status: 400 });
  const { ref, email, name, confirm } = parsed.data;
  const answer = await cancelPurchase(ref, email, confirm ? name : undefined);
  if (!answer) return Response.json({ error: say("We couldn't find a paid booking with that reference and email address. Check both and try again.") }, { status: 404 });
  const { orderId, right, already } = answer;
  if (confirm && right.can) after(() => sendCancelNotice(orderId));
  return Response.json({ right, already: Boolean(already), done: confirm && right.can && !already });
}
