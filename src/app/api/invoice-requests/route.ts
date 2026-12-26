import { z } from "zod";
import { sayer } from "@/i18n/stored";
import { audit } from "@/lib/audit";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { requestInvoice } from "@/lib/invoicing";
import { allow, visitorKey } from "@/lib/ratelimit";
import { BillingSchema } from "@/lib/validate";

const Schema = BillingSchema.extend({
  ref: z.string("Enter your booking reference").trim().min(1, "Enter your booking reference").max(40),
  email: z.string().trim().email("Enter the email address you booked with"),
  note: z.string().trim().max(500).optional(),
});

export async function POST(req: Request) {
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  if (!allow(`invoice:${visitorKey(req)}`, 10, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: say(parsed.error.issues[0]?.message ?? "Check the form.") }, { status: 400 });
  const { ref, email, note, ...billing } = parsed.data;
  const orderId = await requestInvoice(ref, email, billing, note);
  if (!orderId) return Response.json({ error: say("We couldn't find a paid booking with that reference and email address. Check both and try again.") }, { status: 404 });
  await audit("system", "Customer asked for their invoice", orderId);
  return Response.json({ ok: true });
}
