/** Turns orders, visitor counts and ad spend into the figures on /admin/analytics. No storage of its own. */
import { attemptsOf, ledger, type LedgerRow } from "./billing";
import { CURRENCIES, eurTo } from "./currency";
import { dayOf, today } from "./dates";
import type { AdSpend } from "./settings";
import type { Traffic } from "./traffic";
import { addDays } from "./trip";
import type { Currency, Order, Verdict } from "./types";

export interface Range { from: string; to: string }

/** Last `days` days including today, or everything since the first record. */
export function rangeFor(days: number | null, firstDay: string): Range {
  const to = today();
  return { from: days ? addDays(to, 1 - days) : firstDay < to ? firstDay : to, to };
}

const within = (r: Range) => (day: string) => day >= r.from && day <= r.to;
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
/** Counts by name. Names come from ad links, so nothing may be inherited ("constructor"). */
const counter = (): Record<string, number> => Object.create(null);
/** Leaves out anything that isn't a number, which a made-up source could store before 26 December 2026. */
const add = (m: Record<string, number>, k: string, n = 1) => { if (typeof n === "number") m[k] = (m[k] ?? 0) + n; };
const top = (m: Record<string, number>, n: number) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
export const share = (part: number, whole: number) => (whole ? part / whole : null);

export function toCurrency(amount: number, from: Currency, to: Currency) {
  return (amount / eurTo(from)) * eurTo(to);
}

/** `live` picks real payments; otherwise test and demo payments. */
export function analyse(orders: Order[], traffic: Traffic, adSpend: AdSpend[], range: Range, live: boolean) {
  const inside = within(range);
  const wanted = (mode: string) => (mode === "live") === live;
  const rows = ledger(orders).filter((p) => wanted(p.mode) && inside(dayOf(p.paidAt)));
  // A second payment on the same order is money, but not another sale.
  const sales = [...new Map([...rows].reverse().map((r) => [r.orderId, r])).values()];
  const byId = new Map(orders.map((o) => [o.id, o]));
  const sourceOf = (id: string) => byId.get(id)?.attribution?.source ?? "unknown";

  const visits = counter();
  const checks = counter();
  const checksBySource = counter();
  const verdicts = counter();
  const destinations = counter();
  // Unpaid trips are deleted after 72 hours; their totals stay.
  const goneByMarket = counter();
  const goneBySource = counter();
  let goneCheckouts = 0;
  for (const [day, c] of Object.entries(traffic)) {
    if (!inside(day)) continue;
    for (const [k, n] of Object.entries(c.visits)) add(visits, k, n);
    for (const [k, n] of Object.entries(c.checks)) {
      const [market, source] = k.split("|");
      add(checks, market, n);
      add(checksBySource, source, n);
    }
    for (const [k, n] of Object.entries(c.verdicts)) add(verdicts, k.split("|")[1], n);
    for (const [k, n] of Object.entries(c.destinations)) add(destinations, k, n);
    for (const [k, n] of Object.entries(c.previews ?? {})) {
      const [market, source] = k.split("|");
      add(goneByMarket, market, n);
      add(goneBySource, source, n);
    }
    goneCheckouts += c.checkouts?.[live ? "live" : "test"] ?? 0;
  }

  const previews = orders.filter((o) => inside(dayOf(o.createdAt)));
  const checkouts = orders.filter((o) => attemptsOf(o).some((a) => wanted(a.mode) && inside(dayOf(a.startedAt))));
  const soldIds = new Set(sales.map((s) => s.orderId));
  const published = orders.filter((o) => soldIds.has(o.id) && o.publishedAt);
  const hours = published.map((o) => (new Date(o.publishedAt!).getTime() - new Date(firstPaid(rows, o.id)).getTime()) / 36e5).filter((h) => h >= 0);
  const ads = adSpend.filter((a) => inside(a.date));

  const markets = CURRENCIES.map((m) => {
    const mine = rows.filter((r) => r.currency === m);
    const sold = sales.filter((r) => r.currency === m).length;
    const spend = sum(ads.filter((a) => a.market === m).map((a) => toCurrency(a.amount, a.currency, m)));
    return {
      market: m, checks: checks[m] ?? 0, previews: previews.filter((o) => o.check.currency === m).length + (goneByMarket[m] ?? 0), sold,
      gross: sum(mine.map((r) => r.amount)), refunded: sum(mine.map((r) => r.refunded)), net: sum(mine.map((r) => r.net)),
      spend, costPerSale: spend && sold ? spend / sold : null,
    };
  });

  const sources = [...new Set([...Object.keys(visits), ...Object.keys(checksBySource), ...Object.keys(goneBySource), ...previews.map((o) => sourceOf(o.id)), ...sales.map((s) => sourceOf(s.orderId)), ...ads.map((a) => a.source)])]
    .map((source) => ({
      source, visits: visits[source] ?? 0, checks: checksBySource[source] ?? 0,
      previews: previews.filter((o) => sourceOf(o.id) === source).length + (goneBySource[source] ?? 0),
      sold: sales.filter((s) => sourceOf(s.orderId) === source).length,
      spendEur: sum(ads.filter((a) => a.source === source).map((a) => toCurrency(a.amount, a.currency, "EUR"))),
    }))
    .sort((a, b) => b.sold - a.sold || b.checks - a.checks || b.visits - a.visits);

  return {
    range, markets, sources,
    funnel: [
      ["Visits", sum(Object.values(visits))], ["Budget checks", sum(Object.values(checks))], ["Blueprint previews", previews.length + sum(Object.values(goneByMarket))],
      ["Checkouts started", checkouts.length + goneCheckouts], ["Paid", sales.length], ["Published", published.length],
    ] as Array<[string, number]>,
    sold: sales.length,
    refundedSales: sales.filter((s) => s.refunded > 0).length,
    medianHours: median(hours),
    onTime: share(hours.filter((h) => h <= 1).length, hours.length),
    verdicts: (["feasible", "tight", "unrealistic"] as Verdict[]).map((v) => [v, verdicts[v] ?? 0] as [Verdict, number]),
    destinations: top(destinations, 8),
    tiers: (["blueprint", "assisted"] as const).map((t) => [t, sales.filter((s) => s.tier === t).length] as const),
    revenue: CURRENCIES.map((m) => ({ market: m, points: series(rows.filter((r) => r.currency === m), range) })),
  };
}

const firstPaid = (rows: LedgerRow[], id: string) => rows.filter((r) => r.orderId === id).map((r) => r.paidAt).sort()[0];

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface Point { from: string; to: string; value: number; count: number }

/** Money received per day, or per week or month when the range is long. Refunds are not deducted here. */
export function series(rows: LedgerRow[], range: Range): Point[] {
  const days: string[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) days.push(d);
  const size = days.length <= 31 ? 1 : days.length <= 190 ? 7 : 30;
  const out: Point[] = [];
  // Group from the end so the last bar is always a full period.
  for (let end = days.length; end > 0; end -= size) {
    const from = days[Math.max(0, end - size)];
    const to = days[end - 1];
    const mine = rows.filter((r) => within({ from, to })(dayOf(r.paidAt)));
    out.unshift({ from, to, value: sum(mine.map((r) => r.amount)), count: mine.length });
  }
  return out;
}

export function firstDay(orders: Order[], traffic: Traffic): string {
  return [...Object.keys(traffic), ...orders.map((o) => dayOf(o.createdAt))].sort()[0] ?? today();
}
