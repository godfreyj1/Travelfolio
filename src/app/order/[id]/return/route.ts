import { after } from "next/server";
import { attemptsOf, confirmPayment } from "@/lib/billing";
import { seeOther } from "@/lib/http";
import { ProcessorError } from "@/lib/payments";
import { draftSafely } from "@/lib/pipeline";
import { getOrder } from "@/lib/store";

export const maxDuration = 300;

export async function GET(req: Request, ctx: RouteContext<"/order/[id]/return">) {
  const { id } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const order = await getOrder(id);
  if (!order) return new Response("Order not found", { status: 404 });
  const ref = q.get("reference") ?? q.get("trxref") ?? q.get("session_id")
    ?? (q.get("mock") === "1" ? attemptsOf(order).find((a) => a.processor === "mock")?.ref : undefined);
  if (ref) {
    try {
      const { paid, first } = await confirmPayment(id, ref);
      if (first) after(() => draftSafely(id));
      if (!paid && order.status === "awaiting_payment") return seeOther(`/order/${id}?payment=failed`);
    } catch (e) {
      console.error("[payment check]", id, e);
      return seeOther(`/order/${id}?payment=${e instanceof ProcessorError ? "failed" : "checking"}`);
    }
  } else if (order.status === "awaiting_payment") {
    return seeOther(`/order/${id}?payment=failed`);
  }
  return seeOther(`/order/${id}`);
}
