/** Which language version a request gets. No Next.js imports, so it can be tested on its own. */
import { barePath } from "./i18n";

export type Route = { kind: "next" } | { kind: "rewrite"; path: string } | { kind: "redirect"; path: string; permanent: boolean };

const BOTS = /bot\b|bot\/|crawl|spider|slurp|inspectiontool|google-|mediapartners|lighthouse|facebookexternalhit|whatsapp|telegram|embedly|preview|headlesschrome/i;

/**
 * Whether someone opening an English address should get the Portuguese page.
 * Their own choice wins. Without one, a visitor in Portugal or Brazil does, except when
 * following a link from our own pages, and never a search engine or link
 * preview: those must be able to read both versions from any country.
 */
export function preferPortuguese(v: { choice?: string; userAgent: string | null; referer: string | null; host: string | null; fetchDest: string | null; country: () => string | undefined }): boolean {
  if (v.fetchDest && v.fetchDest !== "document") return false; // data for a page that is already open
  if (v.choice === "pt") return true;
  if (v.choice === "en") return false;
  if (!v.userAgent || BOTS.test(v.userAgent)) return false;
  try {
    if (v.referer && v.host && new URL(v.referer).host === v.host) return false;
  } catch { /* odd referer: treat as none */ }
  return ["PT", "BR"].includes(v.country() ?? "");
}

/** Orders keep the language of the link the customer was given. */
const isPersonal = (path: string) => /^\/(order|blueprint)(\/|$)/.test(path);

export function routeFor(path: string, wantsPortuguese: () => boolean): Route {
  if (/^\/pt(\/|$)/.test(path)) return { kind: "next" };
  if (/^\/order\/[^/]+\/return$/.test(path)) return { kind: "next" }; // not a page
  if (/^\/en(\/|$)/.test(path)) return { kind: "redirect", path: barePath(path), permanent: true };
  if (!isPersonal(path) && wantsPortuguese()) return { kind: "redirect", path: path === "/" ? "/pt" : `/pt${path}`, permanent: false };
  return { kind: "rewrite", path: path === "/" ? "/en" : `/en${path}` };
}
