/** In-memory limits for one server process. Resets on restart. */
const g = globalThis as typeof globalThis & { __tfHits?: Map<string, { n: number; until: number }> };
const hits = (g.__tfHits ??= new Map());

/** Counts a hit and returns false once `max` is passed within the window. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.until < now) {
    hits.set(key, { n: 1, until: now + windowMs });
    return true;
  }
  h.n += 1;
  return h.n <= max;
}

export const clearLimit = (key: string) => void hits.delete(key);

/** The address our own proxy (nginx) saw: the last entry it appended. */
export const forwardedIp = (h: Pick<Headers, "get">) => h.get("x-forwarded-for")?.split(",").pop()?.trim() || "local";
export const clientIp = (req: Request) => forwardedIp(req.headers);
