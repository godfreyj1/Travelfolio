import { after } from "next/server";
import { applyRefundNotice, confirmPayment, findByPaymentRef, paymentsOf } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { bodyText } from "@/lib/body";
import { bookClaimed, claimFlight, findByHold } from "@/lib/flight-booking";
import { refundStatus, stripeSigned } from "@/lib/payments";
import { draftSafely } from "@/lib/pipeline";
import { listOrders } from "@/lib/store";

export const maxDuration = 300;

/** Stripe notifications (snapshot format). An error answer makes Stripe send the notice again later. */
export async function POST(req: Request) {
  const raw = await bodyText(req, 1_000_000);
  if (raw === null) return new Response("Too large", { status: 413 });
  if (!stripeSigned(raw, req.headers.get("stripe-signature"))) return new Response("Bad signature", { status: 401 });
  const event = JSON.parse(raw);
  const x = event.data?.object ?? {};
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const flight = await findByHold(String(x.id));
    if (flight) {
      if ((await claimFlight(flight.key, String(x.id))) === "claimed") after(() => bookClaimed(flight.key).catch((e) => console.error("[flights]", flight.ref, e)));
      return new Response("ok");
    }
    const order = await findByPaymentRef(String(x.id));
    if (order) {
      const { first } = await confirmPayment(order.id, String(x.id));
      if (first) after(() => draftSafely(order.id));
    } else if (x.metadata?.order_id && x.payment_status === "paid") {
      // Should never happen: trips are only deleted once their checkouts are closed. A person has to refund this in Stripe.
      console.error("[webhook] payment for a trip we no longer have", x.id);
      await audit("system", `Stripe reports a payment (${x.id}) for a trip that is no longer stored. Refund it in Stripe`);
    }
  } else if (typeof event.type === "string" && event.type.startsWith("refund.") && x.payment_intent) {
    for (const o of await listOrders()) {
      const p = paymentsOf(o).find((y) => y.processorId === x.payment_intent);
      if (!p) continue;
      await applyRefundNotice(o.id, {
        paymentRef: p.ref, refundIds: [x.id, x.metadata?.refund_id].filter(Boolean), processorRef: x.id,
        amount: Number(x.amount) / 100, status: refundStatus("stripe", x.status),
      });
      break;
    }
  }
  return new Response("ok");
}
