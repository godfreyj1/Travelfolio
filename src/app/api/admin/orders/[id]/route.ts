import { currentStaff } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { afterPlan } from "@/lib/deliver";
import { sendChoice } from "@/lib/order-mail";
import { draftOrder } from "@/lib/pipeline";
import { plansOk } from "@/lib/plan-edits";
import { can } from "@/lib/staff";
import { getOrder, updateOrder } from "@/lib/store";

const PAID = ["paid", "needs_choice", "drafted", "in_review", "published"];

/** Staff fix-ups after an automatic check fails: save edits, re-run the engine, publish. Refunds are in the billing actions. */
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
      if (body.options !== undefined && !plansOk(body.options)) return Response.json({ error: "Not saved. Every booking link must start with https:// and every amount must be a number." }, { status: 400 });
      const saved = await updateOrder(id, (o) => ({
        reviewerNotes: typeof body.reviewerNotes === "string" ? body.reviewerNotes : order.reviewerNotes,
        entry: body.entry ?? order.entry,
        options: body.options ?? order.options,
        // An open choice is about the plan as it is now.
        ...(o.status === "needs_choice" ? { tradeoff: { ...o.tradeoff, offeredAt: new Date().toISOString() } } : {}),
      }));
      await audit(who, "Saved Blueprint edits", id);
      return Response.json(saved);
    }
    case "redraft": {
      const drafted = await draftOrder(id);
      await audit(who, "Re-ran the engine", id);
      return Response.json(drafted);
    }
    case "publish": {
      if (order.cancellation && !order.publishedAt) return Response.json({ error: "The customer cancelled, so this can't be published. Refund it under Billing." }, { status: 409 });
      if (!order.options?.length) return Response.json({ error: "There's no plan to publish. Re-run the engine or refund." }, { status: 400 });
      const published = await updateOrder(id, (o) => afterPlan(o));
      await sendChoice(id);
      await audit(who, published?.status === "published" ? "Published the Blueprint" : "Approved the Blueprint. It opens once the customer has accepted the trade-off and the confirmation email is sent", id);
      return Response.json(published);
    }
    default:
      return Response.json({ error: "Unknown action" }, { status: 400 });
  }
}
