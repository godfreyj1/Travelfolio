/** Which language version a request gets. No Next.js imports, so it can be tested on its own. */
import { barePath, href, isLang, type Lang } from "./i18n";

export type Route = { kind: "next" } | { kind: "rewrite"; path: string } | { kind: "redirect"; path: string; permanent: boolean };

const BOTS = /bot\b|bot\/|crawl|spider|slurp|inspectiontool|google-|mediapartners|lighthouse|facebookexternalhit|whatsapp|telegram|embedly|preview|headlesschrome/i;

/**
 * The language for someone opening an English address.
 * Their own choice wins. Without one, a visitor in Portugal or Brazil gets that country's Portuguese, except when
 * following a link from our own pages, and never a search engine or link
 * preview: those must be able to read every version from any country.
 */
export function preferredLang(v: { choice?: string; userAgent: string | null; referer: string | null; host: string | null; fetchDest: string | null; country: () => string | undefined }): Lang {
  if (v.fetchDest && v.fetchDest !== "document") return "en"; // data for a page that is already open
  if (isLang(v.choice)) return v.choice;
  if (!v.userAgent || BOTS.test(v.userAgent)) return "en";
  try {
    if (v.referer && v.host && new URL(v.referer).host === v.host) return "en";
  } catch { /* odd referer: treat as none */ }
  const country = v.country();
  return country === "PT" ? "pt" : country === "BR" ? "br" : "en";
}

/** Orders keep the language of the link the customer was given. */
const isPersonal = (path: string) => /^\/(order|blueprint|shared)(\/|$)/.test(path);

export function routeFor(path: string, wanted: () => Lang): Route {
  if (/^\/(pt|br)(\/|$)/.test(path)) return { kind: "next" };
  if (/^\/order\/[^/]+\/return$/.test(path)) return { kind: "next" }; // not a page
  if (/^\/en(\/|$)/.test(path)) return { kind: "redirect", path: barePath(path), permanent: true };
  const lang = isPersonal(path) ? "en" : wanted();
  if (lang !== "en") return { kind: "redirect", path: href(lang, path), permanent: false };
  return { kind: "rewrite", path: path === "/" ? "/en" : `/en${path}` };
}
