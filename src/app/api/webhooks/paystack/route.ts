import { after } from "next/server";
import { applyRefundNotice, confirmPayment, findByPaymentRef } from "@/lib/billing";
import { bodyText } from "@/lib/body";
import { paystackSigned, refundStatus } from "@/lib/payments";
import { draftSafely } from "@/lib/pipeline";

export const maxDuration = 300;

/** Paystack notifications. An error answer makes Paystack send the notice again later. */
export async function POST(req: Request) {
  const raw = await bodyText(req, 1_000_000);
  if (raw === null) return new Response("Too large", { status: 413 });
  if (!paystackSigned(raw, req.headers.get("x-paystack-signature"))) return new Response("Bad signature", { status: 401 });
  const { event, data } = JSON.parse(raw);
  if (event === "charge.success") {
    const order = await findByPaymentRef(String(data.reference));
    if (order) {
      // Checked again with Paystack, including the amount, before anything is unlocked.
      const { first } = await confirmPayment(order.id, String(data.reference));
      if (first) after(() => draftSafely(order.id));
    }
  } else if (typeof event === "string" && event.startsWith("refund.")) {
    const ref = String(data.transaction_reference ?? data.transaction?.reference);
    const order = await findByPaymentRef(ref);
    if (order) {
      const ids = [data.refund_reference, data.reference, data.id].filter(Boolean).map(String);
      await applyRefundNotice(order.id, {
        paymentRef: ref, refundIds: ids, processorRef: ids[0], amount: Number(data.amount) / 100,
        status: refundStatus("paystack", data.status ?? event.slice("refund.".length)),
      });
    }
  }
  return new Response("ok");
}
