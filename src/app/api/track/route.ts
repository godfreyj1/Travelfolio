import { bodyJson } from "@/lib/body";
import { allow, visitorKey } from "@/lib/ratelimit";
import { countVisit, parseAttribution } from "@/lib/traffic";

export async function POST(req: Request) {
  if (allow(`track:${visitorKey(req)}`, 30, 60_000)) await countVisit(parseAttribution(await bodyJson(req)));
  return new Response(null, { status: 204 });
}
