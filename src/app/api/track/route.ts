import { bodyJson } from "@/lib/body";
import { countryOfIp } from "@/lib/geo";
import { allow, clientIp, visitorKey } from "@/lib/ratelimit";
import { countVisit, parseAttribution } from "@/lib/traffic";

export async function POST(req: Request) {
  if (allow(`track:${visitorKey(req)}`, 30, 60_000)) await countVisit(parseAttribution(await bodyJson(req)), countryOfIp(clientIp(req)));
  return new Response(null, { status: 204 });
}
