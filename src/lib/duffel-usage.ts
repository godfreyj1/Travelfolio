/**
 * Our own limit on Duffel searches, because Duffel sets none (their email, 2 January 2027). Above 1,500 searches
 * per booking they charge for each search and can suspend the account (duffel.com/pricing, services agreement 9.2(b)).
 * When the limit is reached, the site shows our own flight estimates until the next month.
 */
import { mutateJson, readJson } from "./jsonfile";
import { duffelMode } from "./providers/duffel-api";

const FILE = "duffel-searches.json";
/** Duffel's ratio. A month without bookings counts as one booking. */
const PER_MONTH = 1500;
/** Free budget checks stop here, so customers who paid still get real flights. */
const FREE_SHARE = 0.8;

type Usage = Record<string, Partial<Record<"live" | "test", number>>>; // by month, YYYY-MM

/** Thrown instead of searching. The provider then falls back to our estimate. */
export class SearchLimitError extends Error {}

/** DUFFEL_SEARCH_LIMIT when it is a whole number. Otherwise 1,500 for a live key and none for a test key, whose searches cost nothing. */
export function searchLimit(): number | null {
  const own = (process.env.DUFFEL_SEARCH_LIMIT ?? "").trim();
  return /^\d+$/.test(own) ? Number(own) : duffelMode() === "live" ? PER_MONTH : null;
}

const monthOf = (now: Date) => now.toISOString().slice(0, 7);

/** Counts a search before it is made. `paid`: for a customer who bought the Blueprint. */
export function countSearch(paid: boolean, now = new Date()): Promise<void> {
  const limit = searchLimit();
  const mode = duffelMode();
  return mutateJson<Usage, void>(FILE, {}, (all) => {
    const month = (all[monthOf(now)] ??= {});
    const n = month[mode] ?? 0;
    if (limit !== null && n >= (paid ? limit : Math.floor(limit * FREE_SHARE))) throw new SearchLimitError(`Our limit of ${limit} Duffel searches a month is reached`);
    month[mode] = n + 1;
  });
}

export interface SearchUsage { used: number; limit: number | null; freeLimit: number | null; state: "ok" | "near" | "free_stopped" | "stopped" }

export async function searchUsage(now = new Date()): Promise<SearchUsage> {
  const used = (await readJson<Usage>(FILE, {}))[monthOf(now)]?.[duffelMode()] ?? 0;
  const limit = searchLimit();
  if (limit === null) return { used, limit, freeLimit: null, state: "ok" };
  const freeLimit = Math.floor(limit * FREE_SHARE);
  return { used, limit, freeLimit, state: used >= limit ? "stopped" : used >= freeLimit ? "free_stopped" : used >= freeLimit * 0.8 ? "near" : "ok" };
}
