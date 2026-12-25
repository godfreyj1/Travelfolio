import { refundDue } from "@/lib/cancel";
import { fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import type { Order } from "@/lib/types";

/** Tells staff that the customer cancelled, and what to refund by when. */
export default function CancelNotice({ order }: { order: Order }) {
  const c = order.cancellation;
  if (!c) return null;
  const due = refundDue(order);
  return (
    <p className={`rounded-lg px-4 py-3 text-sm ${due ? "bg-rose-50 text-rose-900" : "bg-slate-100 text-slate-700"}`}>
      <b>The customer {order.tradeoff?.answer === "declined" ? "declined the trade-off" : "cancelled"} on {dateTime(c.at)}.</b> {due ? `Refund ${fmtExact(due.left, c.currency)} under Billing by ${dateTime(due.by)}.` : "The refund has been made."} {c.acknowledgedAt ? `We emailed them a confirmation on ${dateTime(c.acknowledgedAt)}.` : "The confirmation email hasn't been sent yet."}
    </p>
  );
}
