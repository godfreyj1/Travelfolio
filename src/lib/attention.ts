/** Things on the admin overview that need a person. */
import { ledger } from "./billing";
import { fmtExact } from "./currency";
import { hoursSince } from "./dates";
import { vatOf } from "./vat";
import { needsCall, waitingSince } from "./calls";
import type { Order } from "./types";

export interface Alert { orderId: string; text: string; money: boolean }

export const isOpen = (o: Order) => ["paid", "drafted", "in_review"].includes(o.status);
export const paidAt = (o: Order) => ledger([o]).at(-1)?.paidAt ?? o.createdAt;
/** Blueprints are promised within 24 hours; flag them with four hours to go. */
export const isLate = (o: Order) => isOpen(o) && hoursSince(paidAt(o)) >= 20;

export function alerts(orders: Order[]): Alert[] {
  const out: Alert[] = [];
  for (const o of orders) {
    const say = (text: string, money = false) => out.push({ orderId: o.id, text, money });
    if (isLate(o)) say(`Due: paid ${hoursSince(paidAt(o))} hours ago and not published`);
    if (o.status === "paid" && Date.now() - new Date(paidAt(o)).getTime() > 10 * 60_000) say("Paid, but the draft wasn't built");
    if (o.emailRequestedAt && !o.emailSentAt) say("Customer is waiting for an email copy");
    for (const p of ledger([o])) if (vatOf(p)?.review) say(`VAT needs checking: ${vatOf(p)!.reason}`, true);
    for (const p of ledger([o])) if (p.duplicate) say(`Paid twice: ${fmtExact(p.amount - p.refunded, p.currency)} should probably be refunded`, true);
    for (const r of o.refunds ?? []) {
      const stuck = r.status === "requested" && Date.now() - new Date(r.at).getTime() > 5 * 60_000;
      if (r.status === "check" || stuck) say(`Refund of ${fmtExact(r.amount, r.currency)} needs checking with the payment company`, true);
    }
    if (needsCall(o) && hoursSince(waitingSince(o)) >= 24) say(`Assisted booking: not finished ${hoursSince(waitingSince(o))} hours after the Blueprint was ready`);
    if (o.invoiceRequest?.status === "open") say("Customer asked for their invoice", true);
  }
  return out;
}
