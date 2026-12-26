import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { planningFee } from "@/lib/currency";
import { asLang } from "@/lib/i18n";
import { allow, visitorKey } from "@/lib/ratelimit";
import { getSettings } from "@/lib/settings";
import { budgetCheck } from "@/lib/solver";
import { countCheck, parseAttribution } from "@/lib/traffic";
import { parseCheck } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await bodyJson(req);
  const say = sayer(asLang(body?.lang));
  // Each check can ask our suppliers for live prices. Generous, because a whole office or mobile network can share one address.
  if (!allow(`check:${visitorKey(req)}`, 60, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  const r = parseCheck(body);
  if ("error" in r) return Response.json({ error: say(r.error) }, { status: 400 });
  try {
    const result = await budgetCheck(r.check);
    const { fees } = await getSettings();
    const blueprintFee = planningFee("blueprint", r.check.days, r.check.currency, fees);
    // Counting must never get in the way of the answer.
    await countCheck(r.check, result.verdict, parseAttribution(body?.attribution), blueprintFee).catch((e) => console.error("[traffic]", e));
    return Response.json({ ...result, message: say(result.message), insights: result.insights?.map((i) => ({ ...i, title: say(i.title), text: say(i.text) })), blueprintFee });
  } catch (e) {
    // The reason can name files or suppliers, so it stays in the log.
    console.error("[check]", e);
    return Response.json({ error: say("That didn't work. Please try again.") }, { status: 500 });
  }
}
