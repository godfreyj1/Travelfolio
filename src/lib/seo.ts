/** What search engines are told about the public pages: titles, addresses, languages and the sitemap. */
import type { Metadata } from "next";
import { COMPANY } from "./company";
import { CURRENCIES, type FeeTable } from "./currency";
import { publicUrl } from "./http";
import { LANGS, type Lang } from "./i18n";
import type { Currency } from "./types";

export type Locale = Lang;

/** English has no prefix. "en" rather than "en-GB" so it also matches searchers in South Africa and Australia, and "pt" so it also matches Portuguese speakers outside Portugal and Brazil. */
const LOCALES: Record<Locale, { prefix: string; hreflang: string; og: string }> = {
  en: { prefix: "", hreflang: "en", og: "en_GB" },
  pt: { prefix: "/pt", hreflang: "pt", og: "pt_PT" },
  br: { prefix: "/br", hreflang: "pt-BR", og: "pt_BR" },
};

/**
 * Every page that should be found in search, with the languages it exists in.
 * A page left out of this list isn't in the sitemap. Private pages are kept out of search in next.config.ts.
 */
export const PUBLIC_PAGES: Record<string, Locale[]> = {
  "/": LANGS,
  "/sample": LANGS,
  "/invoice": LANGS,
  "/terms": LANGS,
  "/privacy": LANGS,
  "/cancel": LANGS,
  "/cookies": LANGS,
};

export const siteUrl = () => publicUrl() || "http://localhost:3000";

/** Full address of a page, given its English path. */
export function pageUrl(path: string, locale: Locale = "en"): string {
  const full = LOCALES[locale].prefix + (path === "/" ? "" : path);
  return siteUrl() + (full || "/");
}

/** Every language version of a page, for hreflang. Undefined while there is only one. */
export function languagesOf(path: string): Record<string, string> | undefined {
  const locales = PUBLIC_PAGES[path] ?? [];
  if (locales.length < 2) return undefined;
  return {
    ...Object.fromEntries(locales.map((l) => [LOCALES[l].hreflang, pageUrl(path, l)])),
    "x-default": pageUrl(path),
  };
}

/** Metadata for a public page. `path` is always the English path, such as "/sample". */
export function pageMeta(path: string, { title, description }: { title: string; description: string }, locale: Locale = "en"): Metadata {
  const url = pageUrl(path, locale);
  const image = { url: `${siteUrl()}/og.png`, width: 1200, height: 630, alt: "Travelfolio" };
  return {
    title,
    description,
    alternates: { canonical: url, languages: languagesOf(path) },
    openGraph: { type: "website", siteName: "Travelfolio", title, description, url, locale: LOCALES[locale].og, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

const orgId = () => `${siteUrl()}/#organization`;

/** Who runs the site. Add only facts that visitors can also read on the site. */
export const siteSchema = (description: string, locale: Locale = "en") => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": orgId(), name: "Travelfolio", url: pageUrl("/"), logo: `${siteUrl()}/logo.png`, description, legalName: COMPANY.name, vatID: `PT${COMPANY.taxNumber}`, address: { "@type": "PostalAddress", ...COMPANY.postal } },
    { "@type": "WebSite", "@id": `${pageUrl("/", locale)}#website`, name: "Travelfolio", url: pageUrl("/", locale), inLanguage: LOCALES[locale].hreflang, publisher: { "@id": orgId() } },
  ],
});

export interface SchemaTier { name: string; description: string; prices: Record<Currency, number> }

/** The planning service and its current prices. We sell planning, not travel, so nothing here is marked as a trip or a travel agency. */
export const serviceSchema = (tiers: SchemaTier[], description: string, locale: Locale = "en") => ({
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${pageUrl("/", locale)}#service`,
  name: "Travelfolio",
  serviceType: "Trip planning",
  description,
  url: pageUrl("/", locale),
  provider: { "@id": orgId() },
  offers: tiers.flatMap((t) => (Object.keys(t.prices) as Currency[]).map((c) => ({
    "@type": "Offer", name: t.name, description: t.description, price: t.prices[c], priceCurrency: c, url: `${pageUrl("/", locale)}#pricing`,
  }))),
});

/** The paid tiers and the free check, priced from the current settings. */
export const schemaPrices = (fees: Record<Currency, FeeTable>) => {
  const each = (price: (c: Currency) => number) => Object.fromEntries(CURRENCIES.map((c) => [c, price(c)])) as Record<Currency, number>;
  const at = (k: keyof FeeTable) => each((c) => fees[c][k]);
  return { free: each(() => 0), short: at("short"), long: at("long"), assisted: at("assisted") };
};
