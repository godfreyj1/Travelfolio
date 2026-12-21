import { previewOrder } from "@/lib/pipeline";
import { newId, saveOrder } from "@/lib/store";
import { BudgetCheckSchema } from "@/lib/validate";

/** Creates an order in "preview" state and computes the masked Blueprint preview. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BudgetCheckSchema.safeParse(body?.check);
  if (!parsed.success) return Response.json({ error: "Invalid trip" }, { status: 400 });
  const order = await saveOrder({
    id: newId(),
    createdAt: new Date().toISOString(),
    status: "preview",
    tier: "blueprint",
    check: parsed.data,
  });
  try {
    await previewOrder(order.id);
  } catch (e) {
    console.error("[preview]", e);
    return Response.json({ error: "We couldn't build a preview for this trip." }, { status: 422 });
  }
  return Response.json({ id: order.id });
}
