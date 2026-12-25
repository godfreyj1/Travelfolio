import { after } from "next/server";
import { isDelivered } from "@/lib/deliver";
import { sendCopy } from "@/lib/order-mail";
import { allow } from "@/lib/ratelimit";
import { getOrder, updateOrder } from "@/lib/store";

/**
 * The traveller asks for a copy of their Blueprint by email. The site sends it when email is
 * set up and the Blueprint is ready. Otherwise the request shows on the admin overview.
 */
export async function POST(_req: Request, ctx: RouteContext<"/api/orders/[id]/email">) {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order || !isDelivered(order)) return Response.json({ error: "Not found" }, { status: 404 });
  // Anyone with the link can ask, so the customer's inbox is protected from repeats.
  if (allow(`copy:${id}`, 3, 24 * 60 * 60_000)) {
    await updateOrder(id, { emailRequestedAt: new Date().toISOString(), emailSentAt: undefined });
    after(() => sendCopy(id));
  }
  return Response.json({ ok: true, email: order.details?.email });
}
