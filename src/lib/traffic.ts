/**
 * Visitor and budget-check counts per day. Only totals are kept: no cookies,
 * IP addresses or anything that identifies a visitor.
 */
import { mutateJson, readJson } from "./jsonfile";
import { attemptsOf } from "./billing";
import { dayOf, today } from "./dates";
import type { Attribution, BudgetCheckInput, Currency, Order, Verdict } from "./types";

export interface DayCounts {
  visits: Record<string, number>; // by source
  checks: Record<string, number>; // by "market|source"
  verdicts: Record<string, number>; // by "market|verdict"
  destinations: Record<string, number>; // by city code
  previews?: Record<string, number>; // deleted unpaid trips, by "market|source"
  checkouts?: Record<string, number>; // deleted unpaid trips that got as far as a checkout, by "live" or "test"
}
export type Traffic = Record<string, DayCounts>;

const FILE = "traffic.json";
const MAX_KEYS = 60; // made-up sources can't grow the file without limit

function bump(m: Record<string, number>, key: string, other: string) {
  const k = Object.hasOwn(m, key) || Object.keys(m).length < MAX_KEYS ? key : other;
  // Own number only: a made-up source called "constructor" would otherwise add to a built-in function.
  const n = Object.hasOwn(m, k) ? m[k] : 0;
  m[k] = (typeof n === "number" ? n : 0) + 1;
}

const day = (t: Traffic, d = today()) => (t[d] ??= { visits: {}, checks: {}, verdicts: {}, destinations: {} });

export const readTraffic = () => readJson<Traffic>(FILE, {});

export const countVisit = (a: Attribution) => mutateJson<Traffic, void>(FILE, {}, (t) => bump(day(t).visits, a.source, "other"));

export const countCheck = (c: BudgetCheckInput, verdict: Verdict, a: Attribution) =>
  mutateJson<Traffic, void>(FILE, {}, (t) => {
    const d = day(t);
    const market: Currency = c.currency;
    bump(d.checks, `${market}|${a.source}`, `${market}|other`);
    bump(d.verdicts, `${market}|${verdict}`, `${market}|${verdict}`);
    for (const code of new Set(c.stops.map((s) => s.code))) bump(d.destinations, code, "other");
  });

/** Keeps the totals for the analytics page when unpaid trips are deleted. */
export const countRemoved = (orders: Order[]) =>
  mutateJson<Traffic, void>(FILE, {}, (t) => {
    for (const o of orders) {
      const d = day(t, dayOf(o.createdAt));
      const market = o.check.currency;
      bump((d.previews ??= {}), `${market}|${o.attribution?.source ?? "unknown"}`, `${market}|other`);
      const first = attemptsOf(o)[0];
      if (first) bump((day(t, dayOf(first.startedAt)).checkouts ??= {}), first.mode === "live" ? "live" : "test", "test");
    }
  });

/** Ad links use ?utm_source=meta&utm_campaign=... ; otherwise the referring site's name. */
export function parseAttribution(x: unknown): Attribution {
  const { source, campaign, referrer } = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const tidy = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) : "");
  const site = tidy(referrer).replace(/^(www|m|l|lm)\./, "");
  const known = /(^|\.)(google|facebook|instagram|bing|linkedin|tiktok|youtube)\./.exec(site)?.[2];
  return { source: tidy(source) || known || site || "direct", campaign: tidy(campaign) || undefined };
}
