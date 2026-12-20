import { planningFee } from "@/lib/currency";
import { startCheckout } from "@/lib/payments";
import { getOrder, updateOrder } from "@/lib/store";
import { DetailsSchema } from "@/lib/validate";

export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/checkout">) {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });
  if (order.status !== "awaiting_payment") return Response.json({ error: "Order already paid" }, { status: 409 });
  const body = await req.json().catch(() => null);
  const details = DetailsSchema.safeParse(body?.details);
  if (!details.success) return Response.json({ error: details.error.issues[0]?.message ?? "Invalid details" }, { status: 400 });
  const tier = body?.tier === "assisted" ? "assisted" : "blueprint";
  const fee = { amount: planningFee(tier, order.check.days, order.check.currency), currency: order.check.currency };
  const updated = (await updateOrder(id, { details: details.data, tier, fee }))!;
  const base = process.env.PUBLIC_BASE_URL ?? new URL(req.url).origin;
  try {
    const { url, ref } = await startCheckout(updated, base);
    await updateOrder(id, { paymentRef: ref });
    return Response.json({ url });
  } catch (e) {
    console.error("[checkout]", e);
    return Response.json({ error: "Payment could not be started. Please try again." }, { status: 502 });
  }
}
