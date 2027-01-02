/**
 * One free price recheck per Blueprint, asked for within 48 hours of delivery. It asks the
 * suppliers for today's price of the same flights and hotels. It never makes a new plan, and
 * the delivered plan stays as it was. It is an extra: it changes no right to cancel or refund.
 * Only prices that came from a supplier can be rechecked; our own estimates wouldn't change.
 */
import { audit } from "./audit";
import { serial } from "./jsonfile";
import { repriceFlight } from "./providers/duffel";
import { ignavOn, repriceIgnav } from "./providers/ignav";
import { repriceHotel } from "./providers/nuitee";
import { getOrder, updateOrder } from "./store";
import { contextFor } from "./trip";
import type { Order, PlanOption, Recheck, RecheckPart } from "./types";

export const RECHECK_HOURS = 48;

/** How to ask again for a flight's price, when the supplier that gave it is still connected. */
const flightPricer = (p: PlanOption) =>
  p.flight.source === "ignav" ? ignavOn() && repriceIgnav : p.flight.source.startsWith("duffel") && Boolean(process.env.DUFFEL_ACCESS_TOKEN) && repriceFlight;
const fromNuitee = (p: PlanOption) => p.hotels.every((h) => h.source.startsWith("nuitee")) && Boolean(process.env.NUITEE_API_KEY);

/** Until when the customer can ask, or null when there is nothing (left) to ask for. */
export function recheckUntil(o: Order, now = Date.now()): string | null {
  if (o.status !== "published" || !o.publishedAt || o.recheck || o.cancellation) return null;
  const until = Date.parse(o.publishedAt) + RECHECK_HOURS * 36e5;
  return now < until && (o.options ?? []).some((p) => flightPricer(p) || fromNuitee(p)) ? new Date(until).toISOString() : null;
}

/** Throws when a supplier can't be reached, so that the customer's one recheck isn't used up. */
async function recheckPlan(o: Order, plan: PlanOption): Promise<Recheck["plans"][number]> {
  const ctx = contextFor(o.check, o.details);
  const was = (c: RecheckPart["category"]) => plan.lines.find((l) => l.category === c)?.amount ?? 0;
  const priceFlight = flightPricer(plan);
  const parts = await Promise.all([
    priceFlight && priceFlight(ctx, plan.flight).then((now): RecheckPart => ({ category: "flights", was: was("flights"), now, test: plan.flight.source.endsWith("-test") })),
    fromNuitee(plan) && Promise.all(plan.hotels.map((h) => repriceHotel(ctx, h))).then((list): RecheckPart => ({
      category: "lodging", was: was("lodging"), now: list.some((n) => n === null) ? null : list.reduce<number>((s, n) => s + n!, 0), test: plan.hotels.some((h) => h.source.endsWith("-test")),
    })),
  ]);
  const done = parts.filter((p): p is RecheckPart => Boolean(p));
  return { key: plan.key, title: plan.title, parts: done, total: done.some((p) => p.now === null) ? null : plan.total + done.reduce((s, p) => s + p.now! - p.was, 0) };
}

export type RecheckAnswer = "done" | "closed" | "failed";

/** One at a time per order, so two clicks can't use two. */
export function runRecheck(id: string): Promise<RecheckAnswer> {
  return serial(`recheck-${id}`, async () => {
    const o = await getOrder(id);
    if (!o || !recheckUntil(o)) return "closed";
    try {
      const plans = await Promise.all(o.options!.map((p) => recheckPlan(o, p)));
      await updateOrder(id, { recheck: { at: new Date().toISOString(), plans: plans.filter((p) => p.parts.length) } });
    } catch (e) {
      console.error("[recheck]", id, e);
      return "failed";
    }
    await audit("system", "Rechecked the prices for the customer", id);
    return "done";
  });
}
