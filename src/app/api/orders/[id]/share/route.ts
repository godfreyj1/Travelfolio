import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { asLang } from "@/lib/i18n";
import { shareKeyFor } from "@/lib/share";

/** Gives the customer the address of the read-only page for their travel companions. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/share">) {
  const { id } = await ctx.params;
  const key = await shareKeyFor(id);
  if (!key) return Response.json({ error: sayer(asLang((await bodyJson(req))?.lang))("That didn't work. Please try again.") }, { status: 404 });
  return Response.json({ key });
}
