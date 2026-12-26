import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { previewOrder } from "@/lib/pipeline";
import { allow, visitorKey } from "@/lib/ratelimit";
import { newId, saveOrder } from "@/lib/store";
import { parseAttribution } from "@/lib/traffic";
import { parseCheck } from "@/lib/validate";

/** Creates an order in "preview" state and computes the masked Blueprint preview. */
export async function POST(req: Request) {
  const body = await bodyJson(req);
  const lang = asLang(body?.lang);
  const say = sayer(lang);
  // Every preview is stored and asks our suppliers for live prices.
  if (!allow(`preview:${visitorKey(req)}`, 30, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  const parsed = parseCheck(body?.check);
  if ("error" in parsed) return Response.json({ error: say(parsed.error) }, { status: 400 });
  const order = await saveOrder({
    id: newId(),
    createdAt: new Date().toISOString(),
    status: "preview",
    tier: "blueprint",
    check: parsed.check,
    lang,
    attribution: parseAttribution(body?.attribution),
  });
  try {
    await previewOrder(order.id);
  } catch (e) {
    console.error("[preview]", e);
    return Response.json({ error: say("We couldn't build a preview for this trip.") }, { status: 422 });
  }
  return Response.json({ id: order.id });
}
