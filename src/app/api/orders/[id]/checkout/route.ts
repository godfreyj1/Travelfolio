import { LEGAL_VERSION } from "@/content/legal/types";
import { sayer } from "@/i18n/stored";
import { translator } from "@/i18n";
import { startNowWords } from "@/lib/agreement";
import { audit } from "@/lib/audit";
import { bodyJson } from "@/lib/body";
import { planningFee } from "@/lib/currency";
import { attemptsOf } from "@/lib/billing";
import { mailProblem } from "@/lib/mail";
import { storageProblem } from "@/lib/storage";
import { demoAllowed, modeOf, startCheckout } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { countryOfIp } from "@/lib/geo";
import { asLang, isLang } from "@/lib/i18n";
import { publicUrl } from "@/lib/http";
import { allow, clientIp, visitorKey } from "@/lib/ratelimit";
import { getOrder, updateOrder } from "@/lib/store";
import { canAskReminder, isExpired } from "@/lib/unpaid";
import { checkEuVat, HOME } from "@/lib/vat";
import { inEu } from "@/lib/countries";
import type { Agreement, CustomerPlace } from "@/lib/types";
import { DATE_RANGE, dateOutOfRange, DetailsSchema } from "@/lib/validate";

export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/checkout">) {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  const body = await bodyJson(req);
  const lang = isLang(body?.lang) ? body.lang : asLang(order?.lang);
  const say = sayer(lang);
  if (!order) return Response.json({ error: say("Order not found") }, { status: 404 });
  if (order.status !== "preview" && order.status !== "awaiting_payment") return Response.json({ error: say("Order already paid") }, { status: 409 });
  if (isExpired(order)) return Response.json({ error: say("This trip has expired. Check your budget again to make a new one.") }, { status: 410 });
  if (!allow(`checkout:${visitorKey(req)}`, 30, 15 * 60_000)) return Response.json({ error: say("Too many tries. Wait 15 minutes and try again.") }, { status: 429 });
  if (!order.options?.length) return Response.json({ error: say("We couldn't find flights for this trip, so there is nothing to buy yet. Go back and change the trip.") }, { status: 409 });
  if (dateOutOfRange(order.check.departDate)) return Response.json({ error: say(DATE_RANGE) }, { status: 409 });
  const details = DetailsSchema.safeParse(body?.details);
  if (!details.success) return Response.json({ error: say(details.error.issues[0]?.message ?? "Invalid details") }, { status: 400 });
  if (body?.agree !== true || body?.startNow !== true) return Response.json({ error: say("Tick both boxes above the pay button to continue.") }, { status: 400 });
  const tier = body?.tier === "assisted" ? "assisted" : "blueprint";
  const { fees, sellAssisted } = await getSettings();
  if (tier === "assisted" && !sellAssisted) return Response.json({ error: say("Assisted Booking isn't on sale at the moment. Refresh the page to buy the Trip Blueprint.") }, { status: 409 });
  if (tier === "assisted" && !details.data.phone) return Response.json({ error: say("Enter your phone number so we can call you.") }, { status: 400 });
  // The number is only for the call, so it isn't kept for customers who don't want one.
  if (tier !== "assisted") Object.assign(details.data, { phone: undefined, callTime: undefined });
  const fee = { amount: planningFee(tier, order.check.days, order.check.currency, fees), currency: order.check.currency };
  const demo = body?.demo === true;
  if (demo && !demoAllowed()) return Response.json({ error: say("Demo payments are switched off on this site.") }, { status: 403 });
  const agreement: Agreement = {
    at: new Date().toISOString(), termsVersion: LEGAL_VERSION, startNow: true, words: startNowWords(tier, translator(lang)).join(" "),
    blueprintFee: planningFee("blueprint", order.check.days, order.check.currency, fees),
  };
  const updated = (await updateOrder(id, (o) => (["preview", "awaiting_payment"].includes(o.status)
    ? { attempts: attemptsOf(o), details: details.data, agreement, tier, fee, lang, status: "awaiting_payment", ...(body?.remind === true && canAskReminder(o) ? { reminder: { email: details.data.email, askedAt: new Date().toISOString() } } : {}) }
    : {})))!;
  if (updated.status !== "awaiting_payment") return Response.json({ error: say("Order already paid") }, { status: 409 });
  const { country, business, billing } = details.data;
  const ip = clientIp(req);
  const place: CustomerPlace = {
    country, business: business === true, taxNumber: billing?.taxNumber, ip, ipCountry: countryOfIp(ip),
    vatCheck: business && billing?.taxNumber && inEu(country) && country !== HOME ? await checkEuVat(billing.taxNumber, country) : undefined,
  };
  const base = publicUrl() || new URL(req.url).origin;
  try {
    // Never take real money for an order that the next update would erase, or that can't be delivered because email is off.
    const lost = !demo && modeOf("stripe") === "live" ? (await storageProblem()) ?? mailProblem() : null;
    if (lost) throw new Error(lost);
    const { url, attempt } = await startCheckout(updated, base, demo);
    // Keep every checkout: the customer may go back and pay an earlier one.
    await updateOrder(id, (o) => ({ paymentRef: attempt.ref, attempts: [...(o.attempts ?? []).filter((a) => a.ref !== attempt.ref), { ...attempt, place, agreement }] }));
    return Response.json({ url });
  } catch (e) {
    console.error("[checkout]", e);
    // For the owner's activity log: no customer email, and not endlessly when every payment fails.
    const why = (e as Error).message.replace(/\S+@\S+/g, "(email)").slice(0, 200);
    if (allow("checkout-failed", 10, 60 * 60_000)) await audit("system", `Payment could not be started: ${why}`, id).catch(() => {});
    const detail = process.env.NODE_ENV !== "production" ? ` (${(e as Error).message})` : "";
    return Response.json({ error: `${say("Payment could not be started.")}${detail}`, demoAvailable: demoAllowed() }, { status: 502 });
  }
}
