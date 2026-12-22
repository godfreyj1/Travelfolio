import Link from "next/link";
import { ModeBadge, STATUS, StatusBadge } from "@/components/admin/Badges";
import { requirePage } from "@/lib/admin";
import { paymentsOf } from "@/lib/billing";
import { fmt, fmtExact } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import { MARKET_LABEL } from "@/lib/settings";
import { can } from "@/lib/staff";
import { listOrders } from "@/lib/store";
import { tripTitle } from "@/lib/trip";
import type { OrderStatus } from "@/lib/types";

const PER_PAGE = 50;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Orders(props: PageProps<"/admin/orders">) {
  const who = await requirePage("orders");
  const sp = await props.searchParams;
  const q = one(sp.q).trim().toLowerCase();
  const status = one(sp.status);
  const market = one(sp.market);
  const found = (await listOrders()).filter((o) =>
    (status === "all" || (status ? o.status === status : o.status !== "preview"))
    && (!market || o.check.currency === market)
    && (!q || [o.id, o.bookingRef, o.details?.name, o.details?.email, tripTitle(o.check), ...paymentsOf(o).flatMap((p) => [p.ref, p.receiptNo])].some((v) => v?.toLowerCase().includes(q))));
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(one(sp.page))) || 1));
  const link = (n: number) => `/admin/orders?${new URLSearchParams({ q, status, market, page: String(n) })}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Orders</h1>
        {can(who, "billing") && <a className="btn-ghost" href="/api/admin/export/orders" download>Download orders (CSV)</a>}
      </div>
      <form className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1"><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={q} className="input" placeholder="Reference, name, email, city or payment" /></div>
        <div><label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="">All except previews</option><option value="all">Everything</option>
            {(Object.keys(STATUS) as OrderStatus[]).filter((s) => s !== "drafted").map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}
          </select></div>
        <div><label className="label" htmlFor="market">Market</label>
          <select id="market" name="market" defaultValue={market} className="input"><option value="">Both</option><option value="ZAR">{MARKET_LABEL.ZAR}</option><option value="EUR">{MARKET_LABEL.EUR}</option></select></div>
        <button className="btn">Search</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Trip</th><th>Budget</th><th>Fee</th><th>Created</th><th>Status</th></tr></thead>
          <tbody>
            {found.length === 0 && <tr><td colSpan={7} className="text-center text-slate-500">No orders match.</td></tr>}
            {found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((o) => (
              <tr key={o.id}>
                <td><Link className="font-mono text-brand underline" href={`/admin/orders/${o.id}`}>{o.id}</Link></td>
                <td>{o.details?.name ?? "-"}</td>
                <td>{tripTitle(o.check)} · {o.check.days}d</td>
                <td className="num">{fmt(o.check.budget, o.check.currency)}</td>
                <td className="whitespace-nowrap">{o.fee ? fmtExact(o.fee.amount, o.fee.currency) : "-"} {paymentsOf(o)[0] && <ModeBadge mode={paymentsOf(o)[0].mode} />}</td>
                <td className="whitespace-nowrap">{dateTime(o.createdAt)}</td>
                <td><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex gap-4 text-sm text-slate-600">
        <span>{found.length} order{found.length === 1 ? "" : "s"}{pages > 1 ? `, page ${page} of ${pages}` : ""}</span>
        {page > 1 && <Link className="text-brand underline" href={link(page - 1)}>Previous</Link>}
        {page < pages && <Link className="text-brand underline" href={link(page + 1)}>Next</Link>}
      </p>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
