import { isAdmin } from "@/lib/admin";
import { draftOrder } from "@/lib/pipeline";
import { getOrder, updateOrder } from "@/lib/store";

/** Reviewer actions: save edits, re-run the draft, publish, refund mark. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/orders/[id]">) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorised" }, { status: 401 });
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order) return Response.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));

  switch (body.action) {
    case "save":
      return Response.json(await updateOrder(id, {
        reviewerNotes: typeof body.reviewerNotes === "string" ? body.reviewerNotes : order.reviewerNotes,
        entry: body.entry ?? order.entry,
        options: body.options ?? order.options,
      }));
    case "redraft":
      return Response.json(await draftOrder(id));
    case "verify-prices":
      return Response.json(await updateOrder(id, { pricesVerifiedAt: new Date().toISOString() }));
    case "publish":
      if (!order.pricesVerifiedAt) return Response.json({ error: "Mark prices as verified first" }, { status: 400 });
      return Response.json(await updateOrder(id, { status: "published", publishedAt: new Date().toISOString() }));
    case "refunded":
      return Response.json(await updateOrder(id, { status: "refunded" }));
    default:
      return Response.json({ error: "Unknown action" }, { status: 400 });
  }
}
