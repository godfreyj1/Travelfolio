import Link from "next/link";
import { ModeBadge, StatusBadge } from "@/components/admin/Badges";
import Tile from "@/components/admin/Tile";
import { requirePage } from "@/lib/admin";
import { alerts, isLate, isOpen, paidAt } from "@/lib/attention";
import { ledger, totals } from "@/lib/billing";
import { CURRENCIES, fmt, fmtExact } from "@/lib/currency";
import { dayOf, hoursSince, today } from "@/lib/dates";
import { daysWaiting, readExports } from "@/lib/invoicing";
import { searchUsage } from "@/lib/duffel-usage";
import { listFlights, needsPerson } from "@/lib/flight-booking";
import { liveProviders } from "@/lib/providers";
import { getSettings } from "@/lib/settings";
import { storageProblem } from "@/lib/storage";
import { can, listStaff, OWNER } from "@/lib/staff";
import { listOrders } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

export default async function AdminHome() {
  const who = await requirePage("orders");
  const [orders, staff, settings, lost] = await Promise.all([listOrders(), listStaff(), getSettings(), storageProblem()]);
  const queue = orders.filter(isOpen).sort((a, b) => paidAt(a).localeCompare(paidAt(b)));
  const money = can(who, "billing");
  const todo = alerts(orders).filter((a) => money || !a.money);
  const month = today().slice(0, 7);
  const rows = ledger(orders).filter((r) => r.mode === "live" && dayOf(r.paidAt).startsWith(month));
  const names = new Map([[OWNER.id, OWNER.name], ...staff.map((s) => [s.id, s.name] as [string, string])]);
  const p = liveProviders();
  const behind = money ? daysWaiting(orders, await readExports()) : [];
  const flights = money ? (await listFlights()).filter(needsPerson).length : 0;
  const searches = money ? await searchUsage() : null;
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Overview</h1>
        <p className="mt-1 text-xs text-slate-500">Data sources: flights {p.flights} · hotels {p.hotels} · transfers {p.transfers} · activities {p.activities}</p>
      </div>
      {lost && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">{lost} Real payments are refused until this is fixed.</p>}
      {can(who, "manage") && !settings.seller.legalName && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Proofs of payment don&apos;t show your business name yet. <Link href="/admin/settings" className="font-semibold underline">Add your business details</Link></p>
      )}
      {behind.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Sales from {behind.length} day{behind.length === 1 ? " haven\u2019t" : "s haven\u2019t"} been handed over for invoicing. <Link href={settings.primavera.on ? "/admin/invoices?view=primavera" : "/admin/invoices"} className="font-semibold underline">Open {settings.primavera.on ? "Primavera" : "daily sales"}</Link></p>
      )}
      {flights > 0 && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900">{flights} flight booking{flights === 1 ? " needs" : "s need"} checking while a customer&apos;s card is held. <Link href="/admin/flights" className="font-semibold underline">Open flights</Link></p>}
      {searches && searches.state !== "ok" && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Duffel searches are {searches.state === "near" ? "close to" : "at"} our monthly limit ({searches.used} of {searches.limit}). <Link href="/admin/flights" className="font-semibold underline">What this means</Link></p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Blueprints needing a person" value={queue.length} note="Paid Blueprints publish automatically" />
        <Tile label="Overdue" value={queue.filter(isLate).length} note="Paid over an hour ago, not published" />
        {money && CURRENCIES.map((c) => {
          const t = totals(rows, c);
          return <Tile key={c} label={`Kept this month, ${c}`} value={fmtExact(t.net, c)} note={`${t.count} live payment${t.count === 1 ? "" : "s"}, after refunds and known fees`} />;
        })}
      </div>

      {todo.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Needs attention</h2>
          <ul className="divide-y divide-slate-200 rounded-2xl border border-amber-300 bg-amber-50 text-sm">
            {todo.map((a, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-3"><span>{a.text}</span><Link className="font-mono text-brand underline" href={`/admin/orders/${a.orderId}`}>{a.orderId}</Link></li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">Blueprints the platform couldn&apos;t finish, oldest first</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Trip</th><th>Fee</th><th>Waiting</th><th>Assigned to</th><th>Status</th></tr></thead>
            <tbody>
              {queue.length === 0 && <tr><td colSpan={6} className="text-center text-slate-500">Nothing waiting. Paid Blueprints are checked and published automatically.</td></tr>}
              {queue.map((o) => (
                <tr key={o.id}>
                  <td><Link className="font-mono text-brand underline" href={`/admin/orders/${o.id}`}>{o.id}</Link></td>
                  <td>{tripTitle(o.check)} · {o.check.days}d · cap {fmt(o.check.budget, o.check.currency)}</td>
                  <td className="whitespace-nowrap">{o.fee ? fmtExact(o.fee.amount, o.fee.currency) : "-"} {ledger([o])[0] && <ModeBadge mode={ledger([o])[0].mode} />}</td>
                  <td className={`whitespace-nowrap ${isLate(o) ? "font-bold text-rose-700" : ""}`}>{hoursSince(paidAt(o))} h</td>
                  <td>{(o.assignedTo && names.get(o.assignedTo)) ?? "Nobody"}</td>
                  <td><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
