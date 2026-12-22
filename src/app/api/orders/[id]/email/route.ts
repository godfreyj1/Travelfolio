import { getOrder, updateOrder } from "@/lib/store";

/**
 * The traveller asks for a copy of their Blueprint by email. No email
 * provider is connected yet, so the request is recorded and shown in the
 * admin "needs attention" list, and staff send the link.
 */
export async function POST(_req: Request, ctx: RouteContext<"/api/orders/[id]/email">) {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order || !["in_review", "published"].includes(order.status)) return Response.json({ error: "Not found" }, { status: 404 });
  await updateOrder(id, { emailRequestedAt: new Date().toISOString(), emailSentAt: undefined });
  return Response.json({ ok: true, email: order.details?.email });
}
