import { translator } from "@/i18n";
import { bodyJson } from "@/lib/body";
import { flightPath, getFlight, payFlights } from "@/lib/flight-booking";
import { bookingOn } from "@/lib/flight-gate";
import { parseTravellers, type TravellerField } from "@/lib/flight-travellers";
import { publicUrl } from "@/lib/http";
import { asLang, href } from "@/lib/i18n";
import { allow } from "@/lib/ratelimit";

export const maxDuration = 60;

/** Takes the passengers and sends the customer to hold their card. */
export async function POST(req: Request, ctx: RouteContext<"/api/flights/[key]">) {
  const { key } = await ctx.params;
  const b = bookingOn() ? await getFlight(key) : null;
  if (!b) return new Response("Not found", { status: 404 });
  const body = await bodyJson(req);
  const lang = asLang(body?.lang);
  const t = translator(lang);
  const no = (error: string, status: number, more: object = {}) => Response.json({ error, ...more }, { status });
  if (!allow(`flight-pay:${key}`, 20, 60 * 60_000)) return no(t("Too many tries. Please wait an hour, or write to us."), 429);
  if (body?.agree !== true) return no(t("Tick the box above the pay button to continue."), 400);
  const parsed = parseTravellers(body?.travellers, b.seats.map((s) => s.age), b.passports, b.legs[b.legs.length - 1].times.date);
  if ("field" in parsed) {
    const what: Record<TravellerField, string> = {
      title: t("Choose a title."), gender: t("Choose the sex shown in the passport."),
      givenName: t("Type the first names as in the passport."), familyName: t("Type the last name as in the passport."), bornOn: t("Enter a valid date of birth."),
      email: t("Enter a valid email address."), phone: t("Enter the phone number with its country code, such as +351 912 345 678."),
      passport: t("Enter a passport that is still valid on the last flight."),
    };
    return no(`${t("Passenger {n}", { n: parsed.index + 1 })}: ${what[parsed.field]}`, 400);
  }
  const base = publicUrl() || new URL(req.url).origin;
  try {
    const r = await payFlights(key, parsed.list, { returnUrl: `${base}/api/flights/${key}/return`, pageUrl: base + href(lang, flightPath(b)) });
    if ("url" in r) return Response.json(r);
    if (r.problem === "age") return no(t("{name} will be {n} on the last flight, which doesn't match the age this price is for. Check the date of birth, or make a new budget check with the right ages.", { name: r.name, n: r.age }), 400);
    if (r.problem === "active") return no(t("These flights are already booked, or being booked. Refresh the page."), 409);
    if (r.problem === "changed") return no(t("The price or the fare rules changed a moment ago. Look at the new ones above, then continue."), 409, { refresh: true });
    return no(t("This price has expired. Ask for today's price again."), 409, { refresh: true });
  } catch (e) {
    console.error("[flights] pay", b.ref, e);
    return no(t("Payment could not be started. Nothing was booked or charged."), 502);
  }
}
