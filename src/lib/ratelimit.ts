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

/**
 * The visitor's address, from the one header a visitor can't fake on this host.
 * On Render (which sets RENDER) that is Cloudflare's cf-connecting-ip; the end of x-forwarded-for is Render's own proxy.
 * Behind our own nginx it is the last x-forwarded-for entry, the one nginx appended.
 */
export const forwardedIp = (h: Pick<Headers, "get">) =>
  (process.env.RENDER ? h.get("cf-connecting-ip") : h.get("x-forwarded-for")?.split(",").pop())?.trim() || "local";
export const clientIp = (req: Request) => forwardedIp(req.headers);

/** What limits count by. One IPv6 connection gets billions of addresses that share their first four groups, so those count as one visitor. */
export function visitorKey(req: Request): string {
  const ip = clientIp(req);
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.split("::");
  const groups = head.split(":").filter(Boolean);
  const after = tail?.split(":").filter(Boolean) ?? [];
  if (tail !== undefined) groups.push(...Array<string>(Math.max(0, 8 - groups.length - after.length)).fill("0"), ...after);
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "").toLowerCase()).join(":")}::/64`;
}
