/** Preview (free, masked) -> payment -> AI draft -> human review. */
import { draftItinerary } from "./ai";
import { solve } from "./solver";
import { getOrder, updateOrder } from "./store";
import type { BlueprintDetails, BudgetCheckInput, PlanOption } from "./types";

/** Defaults used before the traveller has given the paid-step details. */
export function defaultDetails(check: BudgetCheckInput): BlueprintDetails {
  return {
    email: "", name: "", nationality: "", bags: 1, fareFlex: "nonrefundable",
    maxStops: check.routing === "direct" ? 0 : 2, minLayoverHours: 1.5,
    neighbourhood: "any", ground: ["public"], priority: "cabin",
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
  return updateOrder(id, { options: await plan(order.check, defaultDetails(order.check)) });
}

export async function draftOrder(id: string) {
  const order = await getOrder(id);
  if (!order || !order.details) return null;
  const options = await plan(order.check, order.details);
  if (!options.length) {
    return updateOrder(id, { status: "in_review", options: [], reviewerNotes: "No flights met the routing/connection rules. Researcher to source manually." });
  }
  const draft = await draftItinerary(order.check, order.details, options[0]);
  return updateOrder(id, { status: "in_review", options, itinerary: draft.days, entry: draft.entry, pricesVerifiedAt: undefined });
}
