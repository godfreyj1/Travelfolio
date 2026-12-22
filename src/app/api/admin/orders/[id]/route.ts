import { currentStaff } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { draftOrder } from "@/lib/pipeline";
import { can } from "@/lib/staff";
import { getOrder, updateOrder } from "@/lib/store";

const PAID = ["paid", "drafted", "in_review", "published"];

/** Reviewer actions: save edits, re-run the draft, verify prices, publish. Refunds are in the billing actions. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/orders/[id]">) {
  const who = await currentStaff();
  if (!who) return Response.json({ error: "You've been signed out. Sign in again." }, { status: 401 });
  if (!can(who, "review")) return Response.json({ error: "Your account can view orders but not edit them." }, { status: 403 });
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order) return Response.json({ error: "Not found" }, { status: 404 });
  if (!PAID.includes(order.status)) return Response.json({ error: "Only paid orders can be edited." }, { status: 409 });
  const body = await req.json().catch(() => ({}));

  switch (body.action) {
    case "save": {
      const saved = await updateOrder(id, {
        reviewerNotes: typeof body.reviewerNotes === "string" ? body.reviewerNotes : order.reviewerNotes,
        entry: body.entry ?? order.entry,
        options: body.options ?? order.options,
      });
      await audit(who, "Saved Blueprint edits", id);
      return Response.json(saved);
    }
    case "redraft": {
      const drafted = await draftOrder(id);
      await audit(who, "Re-ran the engine", id);
      return Response.json(drafted);
    }
    case "verify-prices": {
      const verified = await updateOrder(id, { pricesVerifiedAt: new Date().toISOString() });
      await audit(who, "Marked prices as verified", id);
      return Response.json(verified);
    }
    case "publish": {
      if (!order.pricesVerifiedAt) return Response.json({ error: "Mark prices as verified first" }, { status: 400 });
      const published = await updateOrder(id, (o) => (o.status === "refunded" ? {} : { status: "published", publishedAt: o.publishedAt ?? new Date().toISOString() }));
      await audit(who, "Published the Blueprint", id);
      return Response.json(published);
    }
    default:
      return Response.json({ error: "Unknown action" }, { status: 400 });
  }
}
