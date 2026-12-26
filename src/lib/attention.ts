/** Things on the admin overview that need a person. */
import { isUnpaid, ledger } from "./billing";
import { refundDue } from "./cancel";
import { fmtExact } from "./currency";
import { mailProblem } from "./mail";
import { isHeld, needsCancelNotice, needsConfirmation } from "./order-mail";
import { dateTime, hoursSince } from "./dates";
import { vatOf } from "./vat";
import { needsCall, waitingSince } from "./calls";
import type { Order } from "./types";

export interface Alert { orderId: string; text: string; money: boolean }

export const isOpen = (o: Order) => ["paid", "needs_choice", "drafted", "in_review"].includes(o.status);
export const paidAt = (o: Order) => ledger([o]).at(-1)?.paidAt ?? o.createdAt;
/** Blueprints build and publish automatically within minutes; anything still open after an hour needs a person. */
export const isLate = (o: Order) => isOpen(o) && hoursSince(paidAt(o)) >= 1;

export function alerts(orders: Order[]): Alert[] {
  const out: Alert[] = [];
  for (const o of orders) {
    const say = (text: string, money = false) => out.push({ orderId: o.id, text, money });
    if (isUnpaid(o) && hoursSince(o.createdAt) >= 120) say("Unpaid trip kept past its 72 hours, because a payment may still arrive or the payment company didn't answer. Check it there", true);
    // A cancelled order only needs its refund, which has its own line below.
    if (o.cancellation) { /* nothing to build */ }
    else if (isHeld(o)) say(`Blueprint ready but held: the confirmation email couldn't be sent${mailProblem() ? ` (${mailProblem()})` : ". Check the customer's address, or send it yourself and mark it on the order"}`);
    else if (o.status === "needs_choice") { if (hoursSince(o.tradeoff?.offeredAt ?? paidAt(o)) >= 24) say("Customer hasn't accepted or declined the trade-off yet. Remind them"); }
    else if (o.status === "in_review") say(o.checks?.find((c) => c.status === "failed")?.note ? `Automatic check failed: ${o.checks.find((c) => c.status === "failed")!.note} Change the trip with the customer or refund.` : "Automatic check failed. Change the trip with the customer or refund.");
    else if (isLate(o)) say(`Paid ${hoursSince(paidAt(o))} hours ago and not published`);
    if (o.status === "paid" && !o.cancellation && Date.now() - new Date(paidAt(o)).getTime() > 10 * 60_000) say("Paid, but the draft wasn't built");
    const due = refundDue(o);
    if (due) say(`Customer cancelled: refund ${fmtExact(due.left, o.cancellation!.currency)} by ${dateTime(due.by)}`, true);
    if (!mailProblem() && !isHeld(o) && needsConfirmation(o) && hoursSince(paidAt(o)) >= 1) say("The purchase confirmation email couldn't be sent. The customer can still cancel");
    if (!mailProblem() && needsCancelNotice(o) && hoursSince(o.cancellation!.at) >= 1) say("The email confirming a cancellation couldn't be sent. Write to the customer");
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
