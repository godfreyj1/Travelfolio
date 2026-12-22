import { sayer } from "@/i18n/stored";
import { asLang } from "@/lib/i18n";
import { previewOrder } from "@/lib/pipeline";
import { newId, saveOrder } from "@/lib/store";
import { parseAttribution } from "@/lib/traffic";
import { parseCheck } from "@/lib/validate";

/** Creates an order in "preview" state and computes the masked Blueprint preview. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const lang = asLang(body?.lang);
  const say = sayer(lang);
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
