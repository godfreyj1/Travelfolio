/** Browser side: which ad or site this visit came from. Kept in memory only, so no cookie notice is needed for it. */
let first: Record<string, string> | null = null;

export function attribution(): Record<string, string> {
  if (first) return first;
  const q = new URLSearchParams(window.location.search);
  let referrer = "";
  try {
    const host = new URL(document.referrer).hostname;
    if (host !== window.location.hostname) referrer = host;
  } catch { /* no referrer */ }
  return (first = { source: q.get("utm_source") ?? "", campaign: q.get("utm_campaign") ?? "", referrer });
}
