/**
 * The customer's 14-day right to cancel (Decreto-Lei 24/2014) and the notices they send.
 * The right ends early only if they agreed at checkout, we confirmed that by email, and
 * only then delivered. Staff make the refund. See docs/LEGAL.md.
 */
import { audit } from "./audit";
import { paymentsOf, refundable } from "./billing";
import { planningFee, type FeeTable } from "./currency";
import { invoicingDay } from "./dates";
import { getSettings } from "./settings";
import { mutateOrders } from "./store";
import type { Currency, Order } from "./types";

const DAYS = 14;

/** Last day to cancel, in Portuguese time. One that falls at a weekend moves to Monday. */
export function lastDay(paidAt: string): string {
  const d = new Date(`${invoicingDay(paidAt)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + DAYS);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export type Right =
  | { can: true; amount: number; currency: Currency; keepsBlueprint: boolean; until: string }
  | { can: false; why: "business" | "refunded" | "late" | "delivered" };

export function rightToCancel(o: Order, fees: Record<Currency, FeeTable>, now = new Date()): Right {
  const pays = paymentsOf(o);
  if (o.details?.business) return { can: false, why: "business" };
  const left = Math.round(pays.reduce((s, p) => s + refundable(o, p), 0) * 100) / 100;
  if (!pays.length || left <= 0) return { can: false, why: "refunded" };
  const until = lastDay(pays.map((p) => p.paidAt).sort().at(-1)!);
  if (invoicingDay(now) > until) return { can: false, why: "late" };

  const confirmed = o.agreement?.startNow && o.confirmationSentAt;
  const after = (at?: string) => Boolean(confirmed && at && confirmed <= at);
  const { currency, tier } = pays.at(-1)!;
  if (after(tier === "assisted" ? o.call?.doneAt : o.publishedAt)) return { can: false, why: "delivered" };
  const keepsBlueprint = tier === "assisted" && after(o.publishedAt);
  const price = keepsBlueprint ? (o.agreement?.blueprintFee ?? planningFee("blueprint", o.check.days, currency, fees)) : 0;
  const amount = Math.max(0, Math.round((left - price) * 100) / 100);
  return amount > 0 ? { can: true, amount, currency, keepsBlueprint, until } : { can: false, why: "refunded" };
}

const plain = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export type CancelAnswer = { orderId: string; right: Right; already?: string } | null;

/** Finds the purchase by reference and email. With `name`, also records the notice, once. */
export async function cancelPurchase(ref: string, email: string, name?: string): Promise<CancelAnswer> {
  const { fees } = await getSettings();
  const mail = email.trim().toLowerCase();
  let recorded = false;
  const answer = await mutateOrders((all): CancelAnswer => {
    const o = Object.values(all).find((x) => paymentsOf(x).length > 0 && x.details?.email?.toLowerCase() === mail
      && (x.bookingRef ? plain(x.bookingRef) === plain(ref) : x.id === ref.trim()));
    if (!o) return null;
    const right = rightToCancel(o, fees);
    if (o.cancellation) return { orderId: o.id, right, already: o.cancellation.at };
    if (name && right.can) {
      o.cancellation = { at: new Date().toISOString(), name, amount: right.amount, currency: right.currency };
      recorded = true;
    }
    return { orderId: o.id, right };
  });
  if (recorded) await audit("system", "Customer cancelled their purchase on the site", answer!.orderId);
  return answer;
}

/** Cancelled, and the money isn't on its way back yet. */
export function refundDue(o: Order): { left: number; by: string } | null {
  if (!o.cancellation) return null;
  const since = (o.refunds ?? []).filter((r) => r.status !== "failed" && r.at >= o.cancellation!.at).reduce((s, r) => s + r.amount, 0);
  const left = Math.round((o.cancellation.amount - since) * 100) / 100;
  if (left <= 0) return null;
  const by = new Date(o.cancellation.at);
  by.setUTCDate(by.getUTCDate() + DAYS);
  return { left, by: by.toISOString() };
}
