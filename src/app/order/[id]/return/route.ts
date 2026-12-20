import { after } from "next/server";
import { verifyPayment } from "@/lib/payments";
import { draftOrder } from "@/lib/pipeline";
import { getOrder, updateOrder } from "@/lib/store";

export const maxDuration = 300;

export async function GET(req: Request, ctx: RouteContext<"/order/[id]/return">) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const order = await getOrder(id);
  if (!order) return new Response("Order not found", { status: 404 });
  if (order.status === "awaiting_payment") {
    const ok = await verifyPayment(order, url.searchParams);
    if (!ok) return Response.redirect(new URL(`/order/${id}?payment=failed`, url), 303);
    await updateOrder(id, { status: "paid" });
    after(async () => {
      try {
        await draftOrder(id);
      } catch (e) {
        console.error("[draft] failed", id, e);
      }
    });
  }
  return Response.redirect(new URL(`/order/${id}`, url), 303);
}
