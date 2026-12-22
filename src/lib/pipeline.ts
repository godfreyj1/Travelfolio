/** Preview (free, masked) -> payment -> AI draft -> automatic checks -> published. */
import { draftItinerary } from "./ai";
import { freeInsights, fullInsights } from "./insights";
import { sendConfirmation } from "./order-mail";
import { solve } from "./solver";
import { getOrder, updateOrder } from "./store";
import { allLive, anyFailed, verifyBlueprint } from "./verify";
import type { BlueprintDetails, BudgetCheckInput, Order, OrderStatus, PlanOption } from "./types";

/** Defaults used before the traveller has given the paid-step details. */
export function defaultDetails(check: BudgetCheckInput): BlueprintDetails {
  return {
    email: "", name: "", nationality: "", bags: 1, fareFlex: "nonrefundable",
    maxStops: check.routing === "direct" ? 0 : 2, minLayoverHours: 1.5,
    neighbourhood: "any", ground: ["public"], country: "ZA", priority: "cabin",
  };
}

async function plan(check: BudgetCheckInput, details: BlueprintDetails): Promise<PlanOption[]> {
  const r = await solve(check, details, "full");
  if (r.options.length) return r.options;
  return r.cheapest ? [{ ...r.cheapest, title: "Closest possible (over your cap)" }] : [];
}

/** Free preview shown before payment. Stored on the order; masked when displayed. */
export async function previewOrder(id: string) {
  const order = await getOrder(id);
  if (!order) return null;
  const options = await plan(order.check, defaultDetails(order.check));
  const flights = options[0]?.lines.find((l) => l.category === "flights")?.amount ?? 0;
  return updateOrder(id, { options, insights: freeInsights(order.check, flights) });
}

/**
 * Drafting takes a while; a refund made in the meantime must stand. A Blueprint
 * that passes the automatic checks is published straight away; one that fails
 * goes to "in_review", which the admin shows as needing a person.
 */
const afterDraft = (o: Order, failed: boolean): OrderStatus => (o.status === "refunded" ? "refunded" : failed ? "in_review" : "published");

export async function draftOrder(id: string) {
  const order = await getOrder(id);
  if (!order || !order.details) return null;
  const options = await plan(order.check, order.details);
  if (!options.length) {
    const checks = verifyBlueprint(order.check, order.details, [], false);
    return updateOrder(id, (o) => ({ status: afterDraft(o, true), options: [], checks, reviewerNotes: "No flights met the routing/connection rules. Contact the customer: change the trip or refund." }));
  }
  const draft = await draftItinerary(order.check, order.details, options[0], order.lang);
  const flights = options[0].lines.find((l) => l.category === "flights")?.amount ?? 0;
  const insights = [...freeInsights(order.check, flights), ...fullInsights(order.check, options[0])];
  const checks = verifyBlueprint(order.check, order.details, options, Boolean(draft.entry));
  const failed = anyFailed(checks);
  const now = new Date().toISOString();
  return updateOrder(id, (o) => ({
    status: afterDraft(o, failed), options, insights, itinerary: draft.days, entry: draft.entry, checks,
    pricesVerifiedAt: allLive(checks) ? now : undefined,
    publishedAt: failed ? o.publishedAt : (o.publishedAt ?? now),
  }));
}

/**
 * For background use after a payment: a failure is logged and shows up on the admin overview.
 * The confirmation goes first, because the right to cancel only ends if it was sent before delivery.
 */
export async function draftSafely(id: string) {
  try {
    await sendConfirmation(id).catch((e) => console.error("[mail]", id, e));
    await draftOrder(id);
  } catch (e) {
    console.error("[draft] failed", id, e);
  }
}
