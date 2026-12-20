import { newId, saveOrder } from "@/lib/store";
import { BudgetCheckSchema } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BudgetCheckSchema.safeParse(body?.check);
  if (!parsed.success) return Response.json({ error: "Invalid trip" }, { status: 400 });
  const order = await saveOrder({
    id: newId(),
    createdAt: new Date().toISOString(),
    status: "awaiting_payment",
    tier: "blueprint",
    check: parsed.data,
  });
  return Response.json({ id: order.id });
}
