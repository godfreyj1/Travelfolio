import { budgetCheck } from "@/lib/solver";
import { BudgetCheckSchema } from "@/lib/validate";

export async function POST(req: Request) {
  const parsed = BudgetCheckSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  try {
    return Response.json(await budgetCheck(parsed.data));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
