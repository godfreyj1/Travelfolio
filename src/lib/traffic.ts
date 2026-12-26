/**
 * Visitor and budget-check counts per day. Only totals are kept: no cookies,
 * IP addresses or anything that identifies a visitor.
 */
import { today } from "./dates";
import { mutateJson, readJson } from "./jsonfile";
import type { Attribution, BudgetCheckInput, Currency, Verdict } from "./types";

export interface DayCounts {
  visits: Record<string, number>; // by source
  checks: Record<string, number>; // by "market|source"
  verdicts: Record<string, number>; // by "market|verdict"
  destinations: Record<string, number>; // by city code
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

const day = (t: Traffic) => (t[today()] ??= { visits: {}, checks: {}, verdicts: {}, destinations: {} });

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

/** Ad links use ?utm_source=meta&utm_campaign=... ; otherwise the referring site's name. */
export function parseAttribution(x: unknown): Attribution {
  const { source, campaign, referrer } = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const tidy = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) : "");
  const site = tidy(referrer).replace(/^(www|m|l|lm)\./, "");
  const known = /(^|\.)(google|facebook|instagram|bing|linkedin|tiktok|youtube)\./.exec(site)?.[2];
  return { source: tidy(source) || known || site || "direct", campaign: tidy(campaign) || undefined };
}
