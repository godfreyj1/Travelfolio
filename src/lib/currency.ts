import type { Lang } from "./i18n";
import type { Currency } from "./types";

/** Every currency we sell in, in the order the admin shows them. */
export const CURRENCIES = ["ZAR", "EUR", "AUD", "BRL"] as const satisfies readonly Currency[];

/** The countries trips can start from (Godfrey, 25 and 26 December 2026), with the currency people there pay in. */
export const HOME_CURRENCY: Record<string, Currency> = { PT: "EUR", ZA: "ZAR", AU: "AUD", BR: "BRL" };

/** Rough units of each currency for 1 euro (the European Central Bank had 18.98, 1.6412 and 6.0418 on 24 December 2026). */
export const ROUGH_RATE: Record<Currency, number> = { EUR: 1, ZAR: 20, AUD: 1.65, BRL: 6 };

/**
 * Units of a currency for 1 euro. Suppliers quote in euros or dollars; we convert into the
 * traveller's currency. FX_EUR_ZAR, FX_EUR_AUD or FX_EUR_BRL in the server's settings come first,
 * then the European Central Bank's latest rate (fetched by nightly.ts), then the rough one.
 */
export function eurTo(currency: Currency): number {
  if (currency === "EUR") return 1;
  const env = Number(process.env[`FX_EUR_${currency}`]);
  return Number.isFinite(env) && env > 0 ? env : bankRates()[currency] ?? ROUGH_RATE[currency];
}

const g = globalThis as typeof globalThis & { __tfRates?: Record<string, number> };
/** Units of each currency for 1 euro, once fetched. On globalThis because Next.js can load this module more than once. */
export const bankRates = (): Record<string, number> => g.__tfRates ?? {};
export const setBankRates = (rates: Record<string, number>) => void (g.__tfRates = rates);

export function convert(amountEur: number, to: Currency): number {
  return Math.round(amountEur * eurTo(to));
}

export function toEur(amount: number, from: Currency): number {
  return amount / eurTo(from);
}

/** Rand always looks the way South Africans write it, and reais on Portuguese pages the way Brazilians do; the others follow the page's language. In English, Australian dollars show as A$, so nobody takes them for US dollars. */
const numberLocale = (currency: Currency, lang: Lang) => (currency === "ZAR" ? "en-ZA" : lang === "en" ? "en-IE" : lang === "br" || currency === "BRL" ? "pt-BR" : "pt-PT");

export function fmt(amount: number, currency: Currency, lang: Lang = "en"): string {
  return new Intl.NumberFormat(numberLocale(currency, lang), {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Shows cents only when there are any, e.g. partial refunds and VAT. */
export function fmtExact(amount: number, currency: Currency, lang: Lang = "en"): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat(numberLocale(currency, lang), {
    style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(amount);
}

export interface FeeTable {
  short: number; // Blueprint, up to 7 days
  long: number; // Blueprint, 8+ days
  assisted: number;
}

/** Planning fees, VAT included. Rand from the business case, section 4; euro raised so that about €45 of the long Blueprint is left after 23% VAT; Australian dollars set near the earlier euro prices, reais near the rand prices (Godfrey, 26 December 2026). The admin settings page can change them. */
export const DEFAULT_FEES: Record<Currency, FeeTable> = {
  EUR: { short: 33, long: 56, assisted: 90 },
  ZAR: { short: 490, long: 850, assisted: 1350 },
  AUD: { short: 49, long: 79, assisted: 129 },
  BRL: { short: 149, long: 269, assisted: 429 },
};

export function planningFee(tier: "blueprint" | "assisted", days: number, currency: Currency, fees = DEFAULT_FEES): number {
  const t = fees[currency];
  if (tier === "assisted") return t.assisted;
  return days <= 7 ? t.short : t.long;
}

/** FX and fee buffer reserved inside the cap (business case: 5–8%). */
export function bufferRate(currency: Currency): number {
  return currency === "EUR" ? 0.06 : 0.08;
}
