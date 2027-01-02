/**
 * Talks to the payment processors. We only ever charge the planning fee;
 * travel itself is paid by the traveller directly to suppliers.
 * Every currency goes through Stripe Checkout, paid out to one bank account.
 * The Paystack code is kept but takes ZAR only with PAYSTACK_ENABLED=1.
 * With no keys configured, a mock checkout marks the order paid (dev only).
 * Recording payments and refunds on orders happens in billing.ts.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { asLang, href } from "./i18n";
import { translator } from "@/i18n";
import type { Currency, CustomerPlace, Order, Payment, PaymentAttempt, PaymentMode, Processor, Refund, RefundStatus } from "./types";

/** Off by default, so a leftover PAYSTACK_SECRET_KEY changes nothing. */
export const paystackOn = () => process.env.PAYSTACK_ENABLED === "1" && Boolean(process.env.PAYSTACK_SECRET_KEY);

export function processorFor(currency: Currency, demo = false): Processor {
  if (demo || process.env.DEMO_PAYMENTS === "1") return "mock";
  if (currency === "ZAR" && paystackOn()) return "paystack";
  if (keyOf("stripe")) return "stripe";
  return "mock";
}

const keyOf = (p: Processor) => ((p === "paystack" ? process.env.PAYSTACK_SECRET_KEY : process.env.STRIPE_SECRET_KEY) ?? "").trim();

/** Only a key we recognise as live counts as real money. */
export function modeOf(p: Processor): PaymentMode {
  if (p === "mock") return "demo";
  return /^[a-z]+_live_/.test(keyOf(p)) ? "live" : "test";
}

/**
 * Demo payments (a pretend checkout page, no money moves): always available in
 * development; on a production build only with ALLOW_MOCK_PAYMENTS=1 or
 * DEMO_PAYMENTS=1 (demo sites).
 */
export function demoAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_MOCK_PAYMENTS === "1" || process.env.DEMO_PAYMENTS === "1";
}

export const toCents = (amount: number) => Math.round(amount * 100);

/** Answer we understood and that said no. Anything else (timeouts, 5xx) means "unknown". */
export class ProcessorError extends Error {}

async function call(p: "stripe" | "paystack", method: "GET" | "POST", path: string, body?: URLSearchParams | object, idempotencyKey?: string) {
  const form = body instanceof URLSearchParams;
  const res = await fetch(`${p === "stripe" ? "https://api.stripe.com/v1" : "https://api.paystack.co"}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${keyOf(p)}`,
      ...(body ? { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: form ? body : body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const json = await res.json().catch(() => null);
  const name = p === "stripe" ? "Stripe" : "Paystack";
  if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 409) throw new ProcessorError(`${name}: ${json?.error?.message ?? json?.message ?? res.status}`);
  if (!res.ok || !json || json.status === false) throw new Error(`${name}: ${json?.error?.message ?? json?.message ?? res.status}`);
  return json;
}

export async function startCheckout(order: Order, baseUrl: string, demo = false): Promise<{ url: string; attempt: PaymentAttempt }> {
  const fee = order.fee!;
  const processor = processorFor(fee.currency, demo);
  const lang = asLang(order.lang);
  const page = baseUrl + href(lang, `/order/${order.id}`);
  const ret = `${baseUrl}/order/${order.id}/return`;
  const attempt = (ref: string): PaymentAttempt => ({ ...fee, ref, processor, mode: modeOf(processor), tier: order.tier, startedAt: new Date().toISOString() });

  if (processor === "stripe") {
    const body = new URLSearchParams({
      mode: "payment",
      success_url: `${ret}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: page,
      locale: lang === "en" ? "en-GB" : lang === "br" || fee.currency === "BRL" ? "pt-BR" : "pt",
      client_reference_id: order.id,
      "metadata[order_id]": order.id,
      billing_address_collection: "required", // proof of the customer's country for VAT
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": fee.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(toCents(fee.amount)),
      "line_items[0][price_data][product_data][name]": translator(lang)(tierName(order.tier)),
    });
    if (order.details?.email) body.set("customer_email", order.details.email);
    const json = await call("stripe", "POST", "/checkout/sessions", body);
    return { url: json.url, attempt: attempt(json.id) };
  }

  if (processor === "paystack") {
    const reference = `tf_${order.id}_${Date.now()}`;
    const json = await call("paystack", "POST", "/transaction/initialize", {
      email: order.details?.email,
      amount: toCents(fee.amount),
      currency: fee.currency,
      reference,
      callback_url: ret,
      metadata: { order_id: order.id },
    });
    return { url: json.data.authorization_url, attempt: attempt(reference) };
  }

  if (!demoAllowed()) throw new Error("STRIPE_SECRET_KEY isn't set on the server");
  return { url: `${page}/demo-checkout`, attempt: attempt(`demo_${order.id}`) };
}

export const tierName = (tier: Order["tier"]) => (tier === "assisted" ? "Travelfolio Assisted Booking" : "Travelfolio Trip Blueprint");

export interface Confirmed {
  paidAt?: string;
  processorFee?: number;
  processorId?: string;
  place?: Pick<CustomerPlace, "address" | "addressCountry" | "cardCountry" | "simulated">;
}

/** A demo has no real address or card, so it pretends they match what the customer said. */
const demoPlace = (a: PaymentAttempt): Confirmed["place"] => ({ addressCountry: a.place?.country, cardCountry: a.place?.country, simulated: true });

/** Asks the processor whether this checkout was really paid, for the right amount. Never trust the redirect alone. */
export async function verifyAttempt(orderId: string, a: PaymentAttempt): Promise<Confirmed | null> {
  if (a.processor === "mock") return demoAllowed() ? { place: demoPlace(a) } : null;
  if (a.processor === "stripe") {
    const s = await call("stripe", "GET", `/checkout/sessions/${encodeURIComponent(a.ref)}?expand[]=payment_intent.latest_charge`);
    const ok = s.payment_status === "paid" && s.client_reference_id === orderId && s.amount_total === toCents(a.amount) && s.currency === a.currency.toLowerCase();
    if (!ok) return null;
    const intent = s.payment_intent;
    const method = intent?.latest_charge?.payment_method_details;
    const ad = s.customer_details?.address;
    return {
      processorId: typeof intent === "string" ? intent : intent?.id,
      place: {
        address: [ad?.line1, ad?.line2, ad?.postal_code, ad?.city, ad?.state].filter(Boolean).join(", ") || undefined,
        addressCountry: ad?.country ?? undefined,
        cardCountry: method?.[method.type]?.country ?? undefined, // cards and SEPA debits carry a country; some methods don't
      },
    };
  }
  const { data } = await call("paystack", "GET", `/transaction/verify/${encodeURIComponent(a.ref)}`);
  if (data?.status !== "success" || data.amount !== toCents(a.amount) || data.currency !== a.currency) return null;
  return { paidAt: data.paid_at ?? undefined, processorFee: typeof data.fees === "number" ? data.fees / 100 : undefined };
}

/** closed: no money can come. open: the customer can still pay. money: paid, or a payment such as Pix may still arrive. */
export type CheckoutState = "closed" | "open" | "money";

/** Asks the processor what can still happen to a checkout. Throws when it can't tell. */
export async function checkoutState(a: PaymentAttempt): Promise<CheckoutState> {
  if (a.processor === "mock") return "closed";
  try {
    if (a.processor === "stripe") {
      const s = await call("stripe", "GET", `/checkout/sessions/${encodeURIComponent(a.ref)}?expand[]=payment_intent`);
      if (s.payment_status === "paid") return "money";
      if (s.status === "expired") return "closed";
      if (s.status === "open") return "open";
      return ["canceled", "requires_payment_method"].includes(s.payment_intent?.status) ? "closed" : "money"; // a delayed payment that failed, or is still on its way
    }
    const { data } = await call("paystack", "GET", `/transaction/verify/${encodeURIComponent(a.ref)}`);
    return ["abandoned", "failed", "reversed"].includes(data?.status) ? "closed" : "money";
  } catch (e) {
    // A test checkout can't hold money, and can't be looked up once the site uses other keys.
    if (a.mode !== "live" && e instanceof ProcessorError) return "closed";
    throw e;
  }
}

const STRIPE_REFUND: Record<string, RefundStatus> = { succeeded: "processed", pending: "pending", requires_action: "pending", failed: "failed", canceled: "failed" };
const PAYSTACK_REFUND: Record<string, RefundStatus> = { processed: "processed", pending: "pending", processing: "pending", "needs-attention": "check", failed: "failed" };
export const refundStatus = (p: Processor, s: string): RefundStatus => (p === "stripe" ? STRIPE_REFUND : PAYSTACK_REFUND)[s] ?? "check";

export async function sendRefund(orderId: string, pay: Payment, r: Refund): Promise<{ status: RefundStatus; processorRef?: string }> {
  if (pay.processor === "mock") return { status: "processed" };
  if (pay.processor === "stripe") {
    const intent = pay.processorId ?? (await call("stripe", "GET", `/checkout/sessions/${encodeURIComponent(pay.ref)}`)).payment_intent;
    const json = await call("stripe", "POST", "/refunds", new URLSearchParams({
      payment_intent: intent, amount: String(toCents(r.amount)), "metadata[order_id]": orderId, "metadata[refund_id]": r.id,
    }), r.id);
    return { status: refundStatus("stripe", json.status), processorRef: json.id };
  }
  // Our own reference stops Paystack from making the same refund twice.
  const { data } = await call("paystack", "POST", "/refund", {
    transaction: pay.ref, amount: toCents(r.amount), currency: r.currency, reference: r.id, merchant_note: `Order ${orderId}: ${r.reason}`.slice(0, 200),
  });
  return { status: refundStatus("paystack", data?.status), processorRef: data?.id === undefined ? undefined : String(data.id) };
}

export async function fetchRefund(p: Processor, processorRef: string): Promise<RefundStatus> {
  if (p === "mock") return "processed";
  if (p === "stripe") return refundStatus(p, (await call("stripe", "GET", `/refunds/${encodeURIComponent(processorRef)}`)).status);
  return refundStatus(p, (await call("paystack", "GET", `/refund/${encodeURIComponent(processorRef)}`)).data?.status);
}

const hexEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Paystack signs the raw body with the secret key (x-paystack-signature, HMAC SHA-512). */
export function paystackSigned(raw: string, signature: string | null): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY;
  return Boolean(key && signature && hexEqual(createHmac("sha512", key).update(raw).digest("hex"), signature));
}

/** Stripe-Signature: t=<seconds>,v1=<HMAC SHA-256 of "t.body">. Rejects anything older than five minutes. */
export function stripeSigned(raw: string, header: string | null, now = Date.now()): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = header.split(",").map((p) => p.trim().split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  if (!t || !(Math.abs(now / 1000 - Number(t)) <= 300)) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return parts.some(([k, v]) => k === "v1" && hexEqual(expected, v ?? ""));
}

// ---- Flight bookings: the card is held first, and charged only once the airline has confirmed ----

export interface Hold { ref: string; processor: "stripe" | "mock"; amount: number; currency: Currency; startedAt: string; intent?: string }

/** Cards only: other ways to pay, such as Pix, can't be held. `name` is what Stripe's page shows. */
export async function startHold(p: { flightRef: string; amount: number; currency: Currency; email: string; name: string; lang: Order["lang"]; returnUrl: string; pageUrl: string }): Promise<{ url: string; hold: Hold }> {
  const hold = { amount: p.amount, currency: p.currency, startedAt: new Date().toISOString() };
  if (process.env.DEMO_PAYMENTS === "1" || !keyOf("stripe")) {
    if (!demoAllowed()) throw new Error("STRIPE_SECRET_KEY isn't set on the server");
    const ref = `demo_${p.flightRef}_${Date.now()}`;
    return { url: `${p.returnUrl}?session_id=${ref}`, hold: { ...hold, ref, processor: "mock" } };
  }
  const lang = asLang(p.lang);
  const json = await call("stripe", "POST", "/checkout/sessions", new URLSearchParams({
    mode: "payment",
    "payment_intent_data[capture_method]": "manual",
    "payment_method_types[0]": "card",
    expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60), // Stripe's shortest is 30 minutes
    success_url: `${p.returnUrl}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: p.pageUrl,
    locale: lang === "en" ? "en-GB" : lang === "br" ? "pt-BR" : "pt",
    client_reference_id: p.flightRef,
    "metadata[flight_ref]": p.flightRef,
    "payment_intent_data[metadata][flight_ref]": p.flightRef,
    customer_email: p.email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": p.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(toCents(p.amount)),
    "line_items[0][price_data][product_data][name]": p.name,
  }));
  return { url: json.url, hold: { ...hold, ref: json.id, processor: "stripe" } };
}

/** Asks Stripe whether the card is really held for the right amount. Null when it isn't. */
export async function readHold(flightRef: string, h: Hold): Promise<{ intent: string } | null> {
  if (h.processor === "mock") return demoAllowed() ? { intent: h.ref } : null;
  const s = await call("stripe", "GET", `/checkout/sessions/${encodeURIComponent(h.ref)}?expand[]=payment_intent`);
  const pi = s.payment_intent;
  const ok = s.client_reference_id === flightRef && pi?.status === "requires_capture" && pi.amount_capturable === toCents(h.amount) && pi.currency === h.currency.toLowerCase();
  return ok ? { intent: pi.id } : null;
}

/** Charges or frees a held card. Safe to repeat: it looks first, and says so when the other one already happened. */
export async function finishHold(h: Hold, how: "capture" | "cancel"): Promise<void> {
  if (h.processor === "mock") return;
  const path = `/payment_intents/${encodeURIComponent(h.intent!)}`;
  const { status } = await call("stripe", "GET", path);
  const done = how === "capture" ? "succeeded" : "canceled";
  if (status === done) return;
  if (status !== "requires_capture") throw new ProcessorError(`Stripe: the payment is "${status}", so it can't be ${how === "capture" ? "charged" : "released"}`);
  const json = await call("stripe", "POST", `${path}/${how}`, new URLSearchParams(), `${h.intent}-${how}`);
  if (json.status !== done) throw new Error(`Stripe: the payment is "${json.status}"`);
}
