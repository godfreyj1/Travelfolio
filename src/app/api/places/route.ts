import { asLang } from "@/lib/i18n";
import { searchPlaces, searchStarts } from "@/lib/world";

/** City suggestions for the search boxes: ?q=what was typed&lang=pt&near=JP. With &start=1: only cities a trip can start from. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const search = p.get("start") ? searchStarts : searchPlaces;
  return Response.json(search(p.get("q") ?? "", asLang(p.get("lang")), p.get("near")?.toUpperCase()), { headers: { "Cache-Control": "public, max-age=3600" } });
}
