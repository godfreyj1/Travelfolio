import type { OrderStatus, PaymentMode, RefundStatus } from "@/lib/types";

export const STATUS: Record<OrderStatus, [string, string]> = {
  preview: ["Preview only", "bg-slate-100 text-slate-600"],
  awaiting_payment: ["Not paid", "bg-slate-100 text-slate-600"],
  paid: ["Paid, no draft yet", "bg-amber-100 text-amber-800"],
  needs_choice: ["Customer to choose", "bg-amber-100 text-amber-800"],
  drafted: ["Held: email not sent", "bg-amber-100 text-amber-800"],
  in_review: ["To review", "bg-sky-100 text-sky-800"],
  published: ["Published", "bg-emerald-100 text-emerald-800"],
  refunded: ["Refunded", "bg-rose-100 text-rose-800"],
};
const REFUND: Record<RefundStatus, [string, string]> = {
  requested: ["Sending", "bg-amber-100 text-amber-800"],
  pending: ["Pending", "bg-amber-100 text-amber-800"],
  processed: ["Refunded", "bg-emerald-100 text-emerald-800"],
  failed: ["Failed", "bg-rose-100 text-rose-800"],
  check: ["Needs checking", "bg-rose-100 text-rose-800"],
};
const pill = "inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs";

export const StatusBadge = ({ status }: { status: OrderStatus }) => <span className={`${pill} ${STATUS[status][1]}`}>{STATUS[status][0]}</span>;
export const RefundBadge = ({ status }: { status: RefundStatus }) => <span className={`${pill} ${REFUND[status][1]}`}>{REFUND[status][0]}</span>;
export const ModeBadge = ({ mode }: { mode: PaymentMode }) => (mode === "live" ? null : <span className={`${pill} bg-violet-100 text-violet-800`}>{mode === "test" ? "Test" : "Demo"}</span>);
