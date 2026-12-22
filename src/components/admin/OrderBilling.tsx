import Link from "next/link";
import { checkPayments, refund, updateRefund } from "@/app/admin/actions";
import { attemptsOf, ledger, refundable } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import type { Order } from "@/lib/types";
import ActionForm from "./ActionForm";
import { ModeBadge, RefundBadge } from "./Badges";
import VatPanel from "./VatPanel";

const NAME = { stripe: "Stripe", paystack: "Paystack", mock: "Demo checkout" } as const;

/** Payments and refunds on one order. Shown only to people with billing access. */
export default function OrderBilling({ order }: { order: Order }) {
  const rows = ledger([order]);
  const real = attemptsOf(order).filter((a) => a.processor !== "mock");
  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Billing</h2>
        {rows.length > 0 && <Link className="text-sm font-semibold text-brand underline" href={`/order/${order.id}/receipt`} target="_blank">Open proof of payment</Link>}
      </div>
      {order.invoiceRequest?.status === "open" && <p className="text-sm font-semibold text-brand">The customer asked for their invoice. <Link className="underline" href="/admin/invoices">See invoice requests</Link></p>}
      {rows.length === 0 && <p className="text-sm text-slate-600">No payment recorded.{real.length > 0 ? ` The customer opened the payment page ${real.length} time${real.length > 1 ? "s" : ""}.` : ""}</p>}
      {real.length > 0 && <ActionForm action={checkPayments} hidden={{ orderId: order.id }} submit="Check payments with the payment company" variant="btn-ghost" />}
      {rows.map((p) => {
        const left = refundable(order, p);
        const refunds = (order.refunds ?? []).filter((r) => r.paymentRef === p.ref);
        return (
          <div key={p.ref} className="space-y-3 border-t border-slate-200 pt-4 text-sm">
            <p><b>{fmtExact(p.amount, p.currency)}</b> via {NAME[p.processor]} on {dateTime(p.paidAt)} <ModeBadge mode={p.mode} /></p>
            <p className="text-slate-600">Proof of payment {p.receiptNo} · {p.invoiceNo ? `invoice ${p.invoiceNo}` : "no invoice number yet"} · reference <span className="break-all font-mono text-xs">{p.ref}</span>{p.processorFee !== undefined ? ` · processor fee ${fmtExact(p.processorFee, p.currency)}` : ""}</p>
            <VatPanel orderId={order.id} p={p} />
            {p.duplicate && <p className="font-semibold text-rose-700">Second payment on the same order. The customer has probably paid twice.</p>}
            {refunds.map((r) => (
              <div key={r.id} className="rounded-lg bg-slate-50 p-3">
                <p>Refund of <b>{fmtExact(r.amount, r.currency)}</b> <RefundBadge status={r.status} /></p>
                <p className="text-slate-600">{r.reason} · {r.by}, {dateTime(r.at)}{r.via === "manual" ? " · made outside this site" : ""}</p>
                {r.error && <p className="text-rose-700">{r.error}</p>}
                {["requested", "pending", "check"].includes(r.status) && (
                  <div className="mt-2 flex flex-wrap items-start gap-4">
                    {r.processorRef && <ActionForm action={updateRefund} hidden={{ orderId: order.id, refundId: r.id, to: "refresh" }} submit="Get latest status" variant="link" className="" />}
                    <ActionForm action={updateRefund} hidden={{ orderId: order.id, refundId: r.id, to: "processed" }} submit="It went through" variant="link" className="" />
                    <ActionForm action={updateRefund} hidden={{ orderId: order.id, refundId: r.id, to: "failed" }} submit="It didn't go through" variant="link" className="" />
                  </div>
                )}
              </div>
            ))}
            {left > 0 && (
              <details>
                <summary className="cursor-pointer font-semibold text-brand">Refund this payment</summary>
                <ActionForm action={refund} hidden={{ orderId: order.id, paymentRef: p.ref }} submit="Refund" variant="btn-danger" className="mt-3 grid gap-3 md:grid-cols-2" key={left}>
                  <div><label className="label" htmlFor={`a-${p.ref}`}>Amount ({p.currency}, up to {left})</label><input id={`a-${p.ref}`} name="amount" inputMode="decimal" defaultValue={left} className="input" required /></div>
                  <div><label className="label" htmlFor={`r-${p.ref}`}>Reason</label><input id={`r-${p.ref}`} name="reason" className="input" maxLength={200} placeholder="e.g. No trip fits the budget" required /></div>
                  <div className="md:col-span-2"><label className="label" htmlFor={`h-${p.ref}`}>How</label>
                    <select id={`h-${p.ref}`} name="how" className="input">
                      <option value="processor">{p.processor === "mock" ? "Demo refund (no money moves)" : `Send it through ${NAME[p.processor]} now`}</option>
                      <option value="manual">I already refunded it elsewhere; only record it</option>
                    </select></div>
                  <label className="flex items-start gap-2 md:col-span-2"><input type="checkbox" name="sure" className="mt-1" required /> <span>I&apos;ve checked the amount. A refund can&apos;t be undone, and a full refund closes the customer&apos;s Blueprint.</span></label>
                </ActionForm>
              </details>
            )}
          </div>
        );
      })}
    </section>
  );
}
