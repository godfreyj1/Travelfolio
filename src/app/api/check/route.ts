import { budgetCheck } from "@/lib/solver";
import { parseCheck } from "@/lib/validate";

export async function POST(req: Request) {
  const r = parseCheck(await req.json().catch(() => null));
  if ("error" in r) return Response.json({ error: r.error }, { status: 400 });
  try {
    return Response.json(await budgetCheck(r.check));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
