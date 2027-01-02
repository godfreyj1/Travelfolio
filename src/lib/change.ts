/**
 * One free change per Blueprint, asked for within 48 hours of delivery: the level of stay, or the dates by up to
 * 3 days. Cities, trip length and travellers stay the same. A new plan replaces the old one only when it is at least
 * as good a match as the plan the customer has; otherwise nothing changes and the free change isn't used up.
 * It is an extra: it doesn't move the delivery date or change any right to cancel or refund. See docs/LEGAL.md.
 */
import { audit } from "./audit";
import { compromisesOf } from "./compromise";
import { activeFlight } from "./flight-booking";
import { serial } from "./jsonfile";
import { CABINS } from "./labels";
import { buildPlan } from "./pipeline";
import { getOrder, mutateOrders } from "./store";
import { addDays, normalizeCheck } from "./trip";
import type { BudgetCheckInput, Compromise, Order, PlanOption } from "./types";
import { dateOutOfRange } from "./validate";
import { blocks } from "./verify";

export const CHANGE_HOURS = 48;
export const CHANGE_DAYS = 3;

export type ChangeRequest = { hotelStars: number } | { departDate: string };
export type ChangeAnswer = "done" | "closed" | "invalid" | "no_fit" | "failed";

const windowEnd = (o: Order) => Date.parse(o.publishedAt ?? "") + CHANGE_HOURS * 36e5;
const open = (o: Order, now: number) => o.status === "published" && !o.cancellation && Boolean(o.options?.length && o.details) && now < windowEnd(o);

/** Until when the customer can still use the change, or null. */
export const changeUntil = (o: Order, now = Date.now()): string | null => (open(o, now) && !o.change ? new Date(windowEnd(o)).toISOString() : null);
/** Whether they can go back to the plan they had first. */
export const canRevert = (o: Order, now = Date.now()) => open(o, now) && Boolean(o.change?.before);

/** The trip with the change made, or null when it isn't one we allow. */
export function changed(check: BudgetCheckInput, r: ChangeRequest): BudgetCheckInput | null {
  if ("hotelStars" in r) return [2, 3, 4, 5].includes(r.hotelStars) && r.hotelStars !== check.hotelStars ? normalizeCheck({ ...check, hotelStars: r.hotelStars }) : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.departDate) || Number.isNaN(Date.parse(r.departDate)) || dateOutOfRange(r.departDate)) return null;
  const by = Math.round((Date.parse(r.departDate) - Date.parse(check.departDate)) / 864e5);
  if (!by || Math.abs(by) > CHANGE_DAYS) return null;
  const car = check.carHire && { ...check.carHire, pickupDate: addDays(check.carHire.pickupDate, by), dropoffDate: addDays(check.carHire.dropoffDate, by) };
  return normalizeCheck({ ...check, departDate: r.departDate, carHire: car });
}

/** A shortfall the customer already accepted may stay, but not grow, and no new one may appear. */
function acceptable(next: Compromise[], had: Compromise[]): boolean {
  return next.every((n) => had.some((h) => {
    if (n.kind === "budget") return h.kind === "budget" && n.over <= h.over;
    if (n.kind === "cabin") return h.kind === "cabin" && h.way === n.way && CABINS.indexOf(n.offered) >= CABINS.indexOf(h.offered);
    return h.kind === n.kind && n.offered >= h.offered;
  }));
}

/** When a supplier is down, the engine falls back to estimates. That must not replace prices that came from a supplier. */
const live = (s: string) => !s.startsWith("estimate");
const lostSupplier = (was: PlanOption, now: PlanOption) =>
  (live(was.flight.source) && !live(now.flight.source)) || (was.hotels.every((h) => live(h.source)) && !now.hotels.every((h) => live(h.source)));

/** One at a time per order, so two clicks can't use two. */
export function runChange(id: string, r: ChangeRequest): Promise<ChangeAnswer> {
  return serial(`change-${id}`, async () => {
    const o = await getOrder(id);
    if (!o || !changeUntil(o) || (await activeFlight(id))) return "closed"; // booked flights would no longer fit
    let check: BudgetCheckInput | null;
    try { check = changed(o.check, r); } catch { return "invalid"; }
    if (!check) return "invalid";
    try {
      const plan = await buildPlan(check, o.details!, o.lang, (options) =>
        options.length > 0 && !lostSupplier(o.options![0], options[0]) && acceptable(compromisesOf(check, options[0]), compromisesOf(o.check, o.options![0])));
      if (!plan.accepted) return plan.options.length && lostSupplier(o.options![0], plan.options[0]) ? "failed" : "no_fit";
      if (blocks(plan.checks, true) && !acceptedOver(o)) return "no_fit";
      const { check: _c, options, itinerary, entry, checks, insights, recheck, pricesVerifiedAt } = o;
      const done = await mutateOrders((all) => {
        const now = all[id];
        // A cancellation, a refund or a colleague's edit made in the meantime must stand.
        if (!now || now.status !== "published" || now.cancellation || now.change || JSON.stringify(now.options) !== JSON.stringify(options)) return false;
        Object.assign(now, {
          check, options: plan.options, itinerary: plan.itinerary, entry: plan.entry, checks: plan.checks, insights: plan.insights, pricesVerifiedAt: plan.pricesVerifiedAt,
          recheck: undefined, // it described the old plan
          change: { at: new Date().toISOString(), ...r, before: { check: _c, options, itinerary, entry, checks, insights, recheck, pricesVerifiedAt } },
        });
        return true;
      });
      if (!done) return "closed";
    } catch (e) {
      console.error("[change]", id, e);
      return "failed";
    }
    await audit("system", "Made the customer's free change to the plan", id);
    return "done";
  });
}

/** A plan over the cap that the customer accepted before delivery fails the cap check every time. */
const acceptedOver = (o: Order) => compromisesOf(o.check, o.options![0]).some((c) => c.kind === "budget");

/** Puts the first plan back. The free change stays used. */
export function revertChange(id: string): Promise<boolean> {
  return serial(`change-${id}`, async () => {
    if (await activeFlight(id)) return false;
    const ok = await mutateOrders((all) => {
      const o = Object.hasOwn(all, id) ? all[id] : null;
      if (!o || !canRevert(o)) return false;
      const { before, ...change } = o.change!;
      Object.assign(o, before, { recheck: before!.recheck, pricesVerifiedAt: before!.pricesVerifiedAt, change: { ...change, revertedAt: new Date().toISOString() } });
      return true;
    });
    if (ok) await audit("system", "Customer went back to their first plan", id);
    return ok;
  });
}
