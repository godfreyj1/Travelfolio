/** Paid order -> AI draft -> human review queue. */
import { draftItinerary } from "./ai";
import { solve } from "./solver";
import { getOrder, updateOrder } from "./store";

export async function draftOrder(id: string) {
  const order = await getOrder(id);
  if (!order || !order.details) return null;
  const r = await solve(order.check, order.details, "full");
  const options = r.options.length ? r.options : [{ ...r.cheapest, title: "Closest possible (over your cap)" }];
  const balanced = options[0];
  const draft = await draftItinerary(order.check, order.details, balanced);
  return updateOrder(id, {
    status: "in_review",
    options,
    itinerary: draft.days,
    entry: draft.entry,
    pricesVerifiedAt: undefined,
  });
}
