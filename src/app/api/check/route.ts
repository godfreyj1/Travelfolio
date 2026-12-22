import { sayer } from "@/i18n/stored";
import { planningFee } from "@/lib/currency";
import { asLang } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import { budgetCheck } from "@/lib/solver";
import { countCheck, parseAttribution } from "@/lib/traffic";
import { parseCheck } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const say = sayer(asLang(body?.lang));
  const r = parseCheck(body);
  if ("error" in r) return Response.json({ error: say(r.error) }, { status: 400 });
  try {
    const result = await budgetCheck(r.check);
    // Counting must never get in the way of the answer.
    await countCheck(r.check, result.verdict, parseAttribution(body?.attribution)).catch((e) => console.error("[traffic]", e));
    const { fees } = await getSettings();
    return Response.json({ ...result, message: say(result.message), insights: result.insights?.map((i) => ({ ...i, title: say(i.title), text: say(i.text) })), blueprintFee: planningFee("blueprint", r.check.days, r.check.currency, fees) });
  } catch (e) {
    return Response.json({ error: say((e as Error).message) }, { status: 422 });
  }
}
