/**
 * Decides when a finished plan may be shown in full (airlines, hotels, booking links).
 * Two things must come first:
 *  - our email confirming the purchase, because the 14-day right to cancel only ends if it was sent before delivery;
 *  - the customer's yes, if the plan needs a trade-off. If they decline, they get a full refund and never see the names.
 * Once delivered, a plan stays delivered. See docs/LEGAL.md.
 */
import { audit } from "./audit";
import { paymentsOf, refundable } from "./billing";
import { CABINS } from "./solver";
import { wantsHome } from "./stay";
import { mutateOrders } from "./store";
import type { BudgetCheckInput, Cabin, Order, PlanOption } from "./types";

export type Compromise =
  | { kind: "budget"; over: number }
  | { kind: "cabin"; way: "out" | "home"; asked: Cabin; offered: Cabin }
  | { kind: "hotel"; asked: number; offered: number }
  | { kind: "home"; asked: number; offered: number };

/** Where a plan falls short of what the customer asked for. */
export function compromisesOf(check: BudgetCheckInput, plan?: PlanOption): Compromise[] {
  if (!plan) return [];
  const out: Compromise[] = [];
  if (plan.underCapBy < 0) out.push({ kind: "budget", over: -plan.underCapBy });
  const lower = (way: "out" | "home", asked: Cabin, offered: Cabin) => {
    if (CABINS.indexOf(offered) < CABINS.indexOf(asked)) out.push({ kind: "cabin", way, asked, offered });
  };
  lower("out", check.cabin, plan.flight.cabinOut);
  lower("home", check.returnCabin ?? check.cabin, plan.flight.cabinBack);
  const asked = check.hotelStars ?? 3;
  const offered = Math.min(...plan.hotels.map((h) => Math.round(h.stars)));
  if (offered < asked) out.push({ kind: wantsHome(check) ? "home" : "hotel", asked, offered });
  return out;
}

/** Demo payments move no money, so nobody has a right to cancel and no email is needed. */
export const mayDeliver = (o: Order) => !o.cancellation && (!o.agreement || Boolean(o.confirmationSentAt) || o.demoPayment === true);

/** The customer has the full plan, or had it before a person took it back to work on. */
export const isDelivered = (o: Order) => Boolean(o.publishedAt) && ["published", "in_review"].includes(o.status);

/** What happens to a paid order whose plan is ready. `blocked`: a check failed that a person must solve. */
export function afterPlan(o: Order, blocked = false): Partial<Order> {
  if (o.status === "refunded") return {};
  if (o.publishedAt) return { status: blocked ? "in_review" : "published" };
  if (o.cancellation) return {};
  if (blocked) return { status: "in_review", tradeoff: undefined };
  const now = new Date().toISOString();
  if (o.tradeoff?.answer !== "accepted" && compromisesOf(o.check, o.options?.[0]).length) return { status: "needs_choice", tradeoff: { offeredAt: now } };
  return mayDeliver(o) ? { status: "published", publishedAt: now } : { status: "drafted" };
}

/** For the moment the confirmation has gone out: delivers a plan that was waiting for it. */
export const releaseAt = (o: Order, at: string): Partial<Order> => (o.status === "drafted" && !o.cancellation ? { status: "published", publishedAt: at } : {});

/** The customer's answer. `offeredAt` names the plan they saw, so a plan changed meanwhile can't be accepted by mistake. */
export async function answerTradeoff(id: string, offeredAt: string, accept: boolean): Promise<boolean> {
  const ok = await mutateOrders((all) => {
    const o = Object.hasOwn(all, id) ? all[id] : null;
    if (!o || o.status !== "needs_choice" || o.cancellation || o.tradeoff?.offeredAt !== offeredAt) return false;
    const at = new Date().toISOString();
    o.tradeoff = { ...o.tradeoff, answer: accept ? "accepted" : "declined", answeredAt: at };
    if (accept) {
      Object.assign(o, afterPlan(o));
    } else {
      const pays = paymentsOf(o);
      const amount = Math.round(pays.reduce((s, p) => s + refundable(o, p), 0) * 100) / 100;
      o.cancellation = { at, name: o.details?.name ?? "", amount, currency: pays.at(-1)!.currency };
    }
    return true;
  });
  if (ok) await audit("system", accept ? "Customer accepted the trade-off" : "Customer declined the trade-off: refund in full", id);
  return ok;
}
