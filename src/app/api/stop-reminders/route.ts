import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { isAddressCode, stopReminders } from "@/lib/no-reminders";
import { allow, visitorKey } from "@/lib/ratelimit";

/** From the link in a reminder. Works long after the trip itself is deleted. */
export async function POST(req: Request) {
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  if (!allow(`stop:${visitorKey(req)}`, 10, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  if (!isAddressCode(body?.k)) return Response.json({ error: say("This link isn't complete. Open it again from the email, or write to us.") }, { status: 400 });
  await stopReminders(body.k);
  return Response.json({ ok: true });
}
