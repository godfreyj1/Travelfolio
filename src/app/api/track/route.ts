import { allow, clientIp } from "@/lib/ratelimit";
import { countVisit, parseAttribution } from "@/lib/traffic";

export async function POST(req: Request) {
  if (allow(`track:${clientIp(req)}`, 30, 60_000)) await countVisit(parseAttribution(await req.json().catch(() => null)));
  return new Response(null, { status: 204 });
}
