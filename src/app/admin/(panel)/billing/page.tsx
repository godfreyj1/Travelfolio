import Link from "next/link";
import { ModeBadge } from "@/components/admin/Badges";
import Tabs from "@/components/admin/Tabs";
import Tile from "@/components/admin/Tile";
import { requirePage } from "@/lib/admin";
import { alerts } from "@/lib/attention";
import { ledger, totals } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime, dayOf, today } from "@/lib/dates";
import { listOrders } from "@/lib/store";

const PER_PAGE = 100;

export default async function Billing(props: PageProps<"/admin/billing">) {
  await requirePage("billing");
  const sp = await props.searchParams;
  const live = sp.money !== "test";
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : "";
  const orders = await listOrders();
  const all = ledger(orders);
  const rows = all.filter((r) => (r.mode === "live") === live && (!month || dayOf(r.paidAt).startsWith(month)));
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const qs = (x: Record<string, string>) => `?${new URLSearchParams(Object.entries({ month, ...(live ? {} : { money: "test" }), ...x }).filter(([, v]) => v))}`;
  const problems = alerts(orders).filter((a) => a.money);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Billing</h1>
        <a className="btn-ghost" href={`/api/admin/export/payments${qs({})}`} download>Download payments (CSV)</a>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tabs label="Payments shown" items={[{ href: `/admin/billing${month ? `?month=${month}` : ""}`, name: "Real payments", on: live }, { href: `/admin/billing?money=test${month ? `&month=${month}` : ""}`, name: "Test and demo payments", on: !live }]} />
        <form className="flex items-center gap-2">
          {!live && <input type="hidden" name="money" value="test" />}
          <label className="text-sm text-slate-600" htmlFor="month">Month</label>
          <input id="month" name="month" type="month" max={today().slice(0, 7)} defaultValue={month} className="input !w-auto" />
          <button className="btn-ghost !px-3 !py-2">Show</button>
          {month && <Link className="text-sm text-brand underline" href={live ? "/admin/billing" : "/admin/billing?money=test"}>All months</Link>}
        </form>
      </div>
      {problems.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-amber-300 bg-amber-50 text-sm">
          {problems.map((a, i) => <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-3"><span>{a.text}</span><Link className="font-mono text-brand underline" href={`/admin/orders/${a.orderId}`}>{a.orderId}</Link></li>)}
        </ul>
      )}
      {(["ZAR", "EUR"] as const).map((c) => {
        const t = totals(rows, c);
        return (
          <section key={c} aria-label={c} className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label={`Received, ${c}`} value={fmtExact(t.gross, c)} note={`${t.count} payment${t.count === 1 ? "" : "s"}`} />
            <Tile label="Refunded" value={fmtExact(t.refunded, c)} />
            <Tile label="Processor fees" value={t.fees ? fmtExact(t.fees, c) : "-"} note="Stripe's fees are in the Stripe dashboard" />
            <Tile label="Kept" value={fmtExact(t.net, c)} note="Before Stripe's fees" />
          </section>
        );
      })}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Proof of payment</th><th>Paid</th><th>Customer</th><th>Order</th><th>Through</th><th className="num">Amount</th><th className="num">Refunded</th><th className="num">Kept</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8} className="text-center text-slate-500">{live && all.length > 0 && !month ? "No real payments yet. Test and demo payments are under the other tab." : "No payments here yet."}</td></tr>}
            {shown.map((r) => (
              <tr key={`${r.orderId}-${r.ref}`}>
                <td className="whitespace-nowrap"><Link className="text-brand underline" href={`/order/${r.orderId}/receipt`}>{r.receiptNo}</Link> <ModeBadge mode={r.mode} /></td>
                <td className="whitespace-nowrap">{dateTime(r.paidAt)}</td><td>{r.customerName || "-"}</td>
                <td><Link className="font-mono text-brand underline" href={`/admin/orders/${r.orderId}`}>{r.orderId}</Link></td>
                <td>{{ paystack: "Paystack", stripe: "Stripe", mock: "Demo" }[r.processor]}</td>
                <td className="num">{fmtExact(r.amount, r.currency)}</td><td className="num">{r.refunded ? fmtExact(r.refunded, r.currency) : "-"}</td><td className="num">{fmtExact(r.net, r.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex gap-4 text-sm">
        {page > 1 && <Link className="text-brand underline" href={`/admin/billing${qs({ page: String(page - 1) })}`}>Newer</Link>}
        {rows.length > page * PER_PAGE && <Link className="text-brand underline" href={`/admin/billing${qs({ page: String(page + 1) })}`}>Older</Link>}
      </p>
      <p className="text-xs text-slate-500">To refund, open the order. Refunds are counted against the month the customer paid.</p>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
