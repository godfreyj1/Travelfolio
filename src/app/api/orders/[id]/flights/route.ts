import { translator } from "@/i18n";
import { bodyJson } from "@/lib/body";
import { priceFlights } from "@/lib/flight-booking";
import { bookingOn } from "@/lib/flight-gate";
import { asLang, href } from "@/lib/i18n";
import { allow } from "@/lib/ratelimit";
import { getOrder } from "@/lib/store";

export const maxDuration = 60;

/** Asks for today's price of the flights in one plan, and answers with the page to book them on. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/flights">) {
  const { id } = await ctx.params;
  if (!bookingOn()) return new Response("Not found", { status: 404 });
  const body = await bodyJson(req);
  const lang = asLang(body?.lang);
  const t = translator(lang);
  const no = (error: string, status: number) => Response.json({ error }, { status });
  if (!allow(`flights:${id}`, 10, 60 * 60_000)) return no(t("Too many tries. Please wait an hour, or write to us."), 429);
  try {
    const r = await priceFlights(id, await getOrder(id), String(body?.plan), lang);
    if ("key" in r) return Response.json({ url: href(lang, `/order/${id}/flights/${r.key}`) });
    if (r.problem === "active") return no(t("These flights are already booked, or being booked. Refresh the page."), 409);
    if (r.problem === "gone") return no(t("The airline no longer offers exactly these flights."), 409);
    return no(t("These flights can't be booked here."), 409);
  } catch (e) {
    console.error("[flights] price", id, e);
    return no(t("We couldn't reach the airline system. Try again in a few minutes."), 502);
  }
}
