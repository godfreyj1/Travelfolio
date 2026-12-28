import { addAdSpend, removeAdSpend } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import BarChart from "@/components/admin/BarChart";
import RankedBars from "@/components/admin/RankedBars";
import Tabs from "@/components/admin/Tabs";
import Tile from "@/components/admin/Tile";
import { requirePage } from "@/lib/admin";
import { analyse, firstDay, pickedRange, rangeFor, share } from "@/lib/analytics";
import { ledger } from "@/lib/billing";
import { CURRENCIES, fmt, fmtExact } from "@/lib/currency";
import { shortDay, today } from "@/lib/dates";
import { findPlace } from "@/lib/world";
import { getSettings, MARKET_LABEL } from "@/lib/settings";
import { listOrders } from "@/lib/store";
import { readTraffic } from "@/lib/traffic";

const RANGES: Array<[string, string, number | null]> = [["7", "7 days", 7], ["30", "30 days", 30], ["90", "90 days", 90], ["all", "All time", null]];
const PRODUCT = { short: "Blueprint, up to 7 days", long: "Blueprint, 8 days or more", assisted: "Assisted Booking" };
const VERDICT = { feasible: "Budget works", tight: "Tight", adjusted: "Fits at a lower level", unrealistic: "Unrealistic" };
/** Steps are counted by date, so a short period can show more sales than checks. A share above 100% means nothing, so leave it out. */
const pct = (n: number | null) => (n === null || n > 1 ? "-" : `${+(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`);

export default async function Analytics(props: PageProps<"/admin/analytics">) {
  await requirePage("analytics");
  const sp = await props.searchParams;
  const chosen = RANGES.find(([k]) => k === sp.range) ?? RANGES[1];
  const live = sp.money !== "test";
  const [orders, traffic, settings] = await Promise.all([listOrders(), readTraffic(), getSettings()]);
  const first = firstDay(orders, traffic);
  const picked = pickedRange(sp.from, sp.to, first);
  const a = analyse(orders, traffic, settings.adSpend, picked ?? rangeFor(chosen[2], first), live);
  const period = picked ? `from=${picked.from}&to=${picked.to}` : `range=${chosen[0]}`;
  const href = (when: string, isLive: boolean) => `/admin/analytics?${when}${isLive ? "" : "&money=test"}`;
  const checks = a.funnel[1][1];
  const testCount = ledger(orders).filter((p) => p.mode !== "live").length;
  const label = (from: string, to: string) => (from === to ? shortDay(from) : `${shortDay(from)} to ${shortDay(to)}`);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Analytics</h1>
      <div className="flex flex-wrap gap-3">
        <Tabs label="Period" items={RANGES.map(([k, name]) => ({ href: href(`range=${k}`, live), name, on: !picked && k === chosen[0] }))} />
        <form className="flex flex-wrap items-center gap-2 text-sm">
          {!live && <input type="hidden" name="money" value="test" />}
          <label className="text-slate-600" htmlFor="from">From</label><input id="from" name="from" type="date" max={today()} defaultValue={a.range.from} key={`f${a.range.from}`} className="input !w-auto" required />
          <label className="text-slate-600" htmlFor="to">to</label><input id="to" name="to" type="date" max={today()} defaultValue={a.range.to} key={`t${a.range.to}`} className="input !w-auto" required />
          <button className="btn-ghost !px-3 !py-2">Show</button>
        </form>
        <Tabs label="Payments counted" items={[{ href: href(period, true), name: "Real payments", on: live }, { href: href(period, false), name: "Test and demo payments", on: !live }]} />
      </div>
      {live && a.sold === 0 && testCount > 0 && <p className="rounded-lg bg-violet-50 px-4 py-3 text-sm text-violet-900">No real payments in this period. You have {testCount} test or demo payment{testCount === 1 ? "" : "s"}: choose &ldquo;Test and demo payments&rdquo; to see them.</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Trips sold" value={a.sold} note={`${a.tiers[0][1]} Blueprint, ${a.tiers[1][1]} Assisted`} />
        <Tile label="Checks that became sales" value={pct(share(a.sold, checks))} note={`${a.sold} of ${checks} budget checks`} />
        <Tile label="Sales with a refund" value={pct(share(a.refundedSales, a.sold))} note={`${a.refundedSales} of ${a.sold}`} />
        <Tile label="Typical time to publish" value={a.medianHours === null ? "-" : `${a.medianHours.toFixed(1)} h`} note={a.onTime === null ? "Nothing published yet" : `${pct(a.onTime)} published within an hour of payment`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {a.revenue.map(({ market, points }) => (
          <BarChart key={market} title={`Payments received, ${MARKET_LABEL[market]} (${market})`} empty="No payments in this period."
            bars={points.map((p) => ({ label: label(p.from, p.to), value: p.value, shown: fmtExact(p.value, market), detail: `${p.count} payment${p.count === 1 ? "" : "s"}` }))} />
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Markets: from visit to sale</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Market</th><th className="num">Visits</th><th className="num">Checks</th><th className="num">Visits that became checks</th><th className="num">Previews</th><th className="num">Sold</th><th className="num">Checks that became sales</th></tr></thead>
            <tbody>
              {a.markets.map((m) => (
                <tr key={m.market}><td>{MARKET_LABEL[m.market]}</td><td className="num">{m.visits}</td><td className="num">{m.checks}</td><td className="num">{a.visitsUnsplit ? "-" : pct(share(m.checks, m.visits))}</td>
                  <td className="num">{m.previews}</td><td className="num">{m.sold}</td><td className="num font-semibold">{pct(share(m.sold, m.checks))}</td></tr>
              ))}
              {a.visitsElsewhere > 0 && <tr><td>Other countries</td><td className="num">{a.visitsElsewhere}</td><td colSpan={5} /></tr>}
              {a.visitsUnsplit > 0 && <tr><td>Country not counted yet</td><td className="num">{a.visitsUnsplit}</td><td colSpan={5} /></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">Visits go by where the visitor is, everything else by the country the trip starts from. Someone in Lisbon who checks a trip from São Paulo counts as a visit for Portugal and a check for Brazil. With only a few sales, these shares change a lot from one sale to the next.</p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Markets: money</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Market</th><th className="num">Received</th><th className="num">Refunded</th><th className="num">Kept</th><th className="num">Kept, in euros</th><th className="num">In euros without VAT</th><th className="num">Per sale without VAT</th><th className="num">Ad spend</th><th className="num">Ad cost per sale</th></tr></thead>
            <tbody>
              {a.markets.map((m) => (
                <tr key={m.market}><td>{MARKET_LABEL[m.market]}</td><td className="num">{fmtExact(m.gross, m.market)}</td><td className="num">{fmtExact(m.refunded, m.market)}</td><td className="num">{fmtExact(m.net, m.market)}</td>
                  <td className="num">{fmtExact(m.eur, "EUR")}</td><td className="num font-semibold">{fmtExact(m.eurNoVat, "EUR")}</td><td className="num">{m.sold ? fmtExact(m.eurNoVat / m.sold, "EUR") : "-"}</td>
                  <td className="num">{m.spend ? fmt(m.spend, m.market) : "-"}</td><td className="num">{m.costPerSale === null ? "-" : fmt(m.costPerSale, m.market)}</td></tr>
              ))}
              <tr className="font-semibold"><td>All markets</td><td colSpan={3} /><td className="num">{fmtExact(a.totalEuros.eur, "EUR")}</td><td className="num">{fmtExact(a.totalEuros.eurNoVat, "EUR")}</td><td className="num">{a.sold ? fmtExact(a.totalEuros.eurNoVat / a.sold, "EUR") : "-"}</td><td colSpan={2} /></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">Refunds count against the day of the original payment. Kept is after refunds but before Stripe&apos;s fees. Euros use the latest exchange rate, not the rate on the day of each sale, so past totals move a little. For bookkeeping, use the invoices.</p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Results at each price</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Market</th><th>Product</th><th className="num">Price</th><th className="num">Checks that showed it</th><th className="num">Sold</th><th className="num">Checks that became sales</th><th className="num">Sales with a refund</th><th className="num">Received after refunds</th></tr></thead>
            <tbody>
              {a.prices.length === 0 && <tr><td colSpan={8} className="text-center text-slate-500">No checks or sales in this period.</td></tr>}
              {a.prices.map((p) => (
                <tr key={`${p.market}${p.product}${p.price}`}><td>{MARKET_LABEL[p.market]}</td><td>{PRODUCT[p.product]}</td><td className="num">{fmtExact(p.price, p.market)}</td><td className="num">{p.checks ?? "-"}</td><td className="num">{p.sold}</td>
                  <td className="num font-semibold">{p.checks === null ? "-" : pct(share(p.sold, p.checks))}</td><td className="num">{p.refundedSales}</td><td className="num">{fmtExact(p.received - p.refunded, p.market)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">After a price change, the old and new price each get their own row. To compare them fairly, look at periods of the same length before and after the change, because season and ads also move sales. Checks have been counted by price since 26 December 2026.</p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <RankedBars title="From visit to published trip" empty="No activity in this period." note="Each step counts what happened in this period, so a visitor and their purchase can fall in different periods. Visits are page loads, not unique people."
          rows={a.funnel.map(([name, value], i) => ({ name, value, extra: i > 1 && value <= a.funnel[i - 1][1] && value > 0 ? `${pct(share(value, a.funnel[i - 1][1]))} of the step before` : undefined }))} />
        <div className="space-y-4">
          <RankedBars title="Budget check results" empty="No budget checks in this period." rows={a.verdicts.map(([v, value]) => ({ name: VERDICT[v], value, extra: checks ? pct(share(value, checks)) : undefined }))} />
          <RankedBars title="Most checked destinations" empty="No budget checks in this period." rows={a.destinations.map(([code, value]) => ({ name: findPlace(code)?.city ?? code, value }))} />
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Where visitors come from</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Source</th><th className="num">Visits</th><th className="num">Checks</th><th className="num">Previews</th><th className="num">Sold</th><th className="num">Ad spend (EUR)</th><th className="num">Ad cost per sale (EUR)</th></tr></thead>
            <tbody>
              {a.sources.length === 0 && <tr><td colSpan={7} className="text-center text-slate-500">No visits in this period.</td></tr>}
              {a.sources.map((s) => <tr key={s.source}><td>{s.source}</td><td className="num">{s.visits}</td><td className="num">{s.checks}</td><td className="num">{s.previews}</td><td className="num">{s.sold}</td><td className="num">{s.spendEur ? fmt(s.spendEur, "EUR") : "-"}</td><td className="num">{s.spendEur && s.sold ? fmt(s.spendEur / s.sold, "EUR") : "-"}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">Put <code>?utm_source=meta&amp;utm_campaign=name</code> at the end of ad links so sales can be matched to the ad.</p>
      </section>

      <section className="card">
        <h2 className="font-semibold">Ad spend</h2>
        <p className="mb-4 text-sm text-slate-600">Enter what you spent on ads to see the cost of each sale.</p>
        <ActionForm action={addAdSpend} submit="Add" clear className="grid grid-cols-2 items-end gap-3 md:grid-cols-6">
          <div><label className="label" htmlFor="date">Date</label><input id="date" name="date" type="date" defaultValue={today()} className="input" required /></div>
          <div><label className="label" htmlFor="ad-market">Market</label><select id="ad-market" name="market" className="input">{CURRENCIES.map((c) => <option key={c} value={c}>{MARKET_LABEL[c]}</option>)}</select></div>
          <div><label className="label" htmlFor="source">Source</label><input id="source" name="source" className="input" placeholder="meta" required /></div>
          <div><label className="label" htmlFor="ad-amount">Amount</label><input id="ad-amount" name="amount" inputMode="decimal" className="input" required /></div>
          <div><label className="label" htmlFor="ad-currency">Paid in</label><select id="ad-currency" name="currency" className="input">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        </ActionForm>
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {[...settings.adSpend].sort((x, y) => y.date.localeCompare(x.date)).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2"><span>{s.date} · {MARKET_LABEL[s.market]} · {s.source} · {fmtExact(s.amount, s.currency)}</span><ActionForm action={removeAdSpend} hidden={{ id: s.id }} submit="Remove" variant="link" className="" /></li>
          ))}
        </ul>
      </section>
      <p className="text-xs text-slate-500">Days follow South African time. Visitor figures are totals only, with no cookies or personal data.</p>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
