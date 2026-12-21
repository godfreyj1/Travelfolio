/**
 * Planning-fee checkout. We only ever charge the planning fee; travel itself
 * is paid by the traveller directly to suppliers.
 * EUR -> Stripe Checkout. ZAR -> Paystack when configured, else Stripe.
 * With no keys configured, a mock checkout marks the order paid (dev only).
 * NOT YET TESTED against live keys.
 */
import type { Currency, Order } from "./types";

export type Processor = "stripe" | "paystack" | "mock";

export function processorFor(currency: Currency, demo = false): Processor {
  if (demo || process.env.DEMO_PAYMENTS === "1") return "mock";
  if (currency === "ZAR" && process.env.PAYSTACK_SECRET_KEY) return "paystack";
  if (process.env.STRIPE_SECRET_KEY) return "stripe";
  return "mock";
}

/**
 * Demo payments (a pretend checkout page, no money moves): always available in
 * development; on a production build only with ALLOW_MOCK_PAYMENTS=1 or
 * DEMO_PAYMENTS=1 (demo sites).
 */
export function demoAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_MOCK_PAYMENTS === "1" || process.env.DEMO_PAYMENTS === "1";
}

export async function startCheckout(order: Order, baseUrl: string, demo = false): Promise<{ url: string; ref: string; processor: Processor }> {
  const fee = order.fee!;
  const processor = processorFor(fee.currency, demo);
  const ret = `${baseUrl}/order/${order.id}/return`;
  const name = order.tier === "assisted" ? "Travelfolio Assisted Booking" : "Travelfolio Trip Blueprint";

  if (processor === "stripe") {
    const body = new URLSearchParams({
      mode: "payment",
      success_url: `${ret}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/order/${order.id}`,
      client_reference_id: order.id,
      "metadata[order_id]": order.id,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": fee.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(Math.round(fee.amount * 100)),
      "line_items[0][price_data][product_data][name]": name,
    });
    if (order.details?.email) body.set("customer_email", order.details.email);
    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`Stripe: ${json?.error?.message ?? res.status}`);
    return { url: json.url, ref: json.id, processor };
  }

  if (processor === "paystack") {
    const reference = `tf_${order.id}_${Date.now()}`;
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: order.details?.email,
        amount: Math.round(fee.amount * 100),
        currency: "ZAR",
        reference,
        callback_url: ret,
        metadata: { order_id: order.id },
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.status) throw new Error(`Paystack: ${json?.message ?? res.status}`);
    return { url: json.data.authorization_url, ref: reference, processor };
  }

  if (!demoAllowed()) throw new Error("No payment processor configured");
  return { url: `${baseUrl}/order/${order.id}/demo-checkout`, ref: `demo_${order.id}`, processor };
}

/** Confirms payment server-side; never trust the redirect alone. */
export async function verifyPayment(order: Order, params: URLSearchParams): Promise<boolean> {
  const fee = order.fee!;
  const processor = processorFor(fee.currency, order.demoPayment);
  if (processor === "stripe") {
    const id = params.get("session_id");
    if (!id || id !== order.paymentRef) return false;
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
    });
    const json = await res.json();
    return res.ok && json.payment_status === "paid" && json.client_reference_id === order.id;
  }
  if (processor === "paystack") {
    const ref = params.get("reference") ?? params.get("trxref");
    if (!ref || ref !== order.paymentRef) return false;
    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
    });
    const json = await res.json();
    return res.ok && json.data?.status === "success" && json.data?.amount === Math.round(fee.amount * 100) && json.data?.currency === "ZAR";
  }
  return params.get("mock") === "1" && demoAllowed();
}
