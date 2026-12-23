import { asLang } from "@/lib/i18n";
import { searchPlaces } from "@/lib/world";

/** City suggestions for the search boxes: ?q=what was typed&lang=pt&near=JP. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return Response.json(searchPlaces(p.get("q") ?? "", asLang(p.get("lang")), p.get("near")?.toUpperCase()), { headers: { "Cache-Control": "public, max-age=3600" } });
}
