import type { Lang } from "./i18n";
import type { Currency } from "./types";

/** Every currency we sell in, in the order the admin shows them. */
export const CURRENCIES = ["ZAR", "EUR", "AUD"] as const satisfies readonly Currency[];

/** The countries trips can start from (Godfrey, 25 December 2026), with the currency people there pay in. */
export const HOME_CURRENCY: Record<string, Currency> = { PT: "EUR", ZA: "ZAR", AU: "AUD" };

/** Rough units of each currency for 1 euro (the European Central Bank had 19.10 and 1.6458 on 22 December 2026). */
export const ROUGH_RATE: Record<Currency, number> = { EUR: 1, ZAR: 20, AUD: 1.65 };

/**
 * Units of a currency for 1 euro. Providers usually quote in EUR/USD; we convert
 * into the traveller's currency. Set FX_EUR_ZAR or FX_EUR_AUD in env to override;
 * a live FX feed can replace this later.
 */
export function eurTo(currency: Currency): number {
  if (currency === "EUR") return 1;
  const env = Number(currency === "ZAR" ? process.env.FX_EUR_ZAR : process.env.FX_EUR_AUD);
  return Number.isFinite(env) && env > 0 ? env : ROUGH_RATE[currency];
}

export function convert(amountEur: number, to: Currency): number {
  return Math.round(amountEur * eurTo(to));
}

export function toEur(amount: number, from: Currency): number {
  return amount / eurTo(from);
}

/** Rand always looks the way South Africans write it; the others follow the page's language. In English, Australian dollars show as A$, so nobody takes them for US dollars. */
const numberLocale = (currency: Currency, lang: Lang) => (currency === "ZAR" ? "en-ZA" : lang === "pt" ? "pt-PT" : "en-IE");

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

/** Planning fees: euro and rand from the business case, section 4; Australian dollars set near the euro prices. The admin settings page can change them. */
export const DEFAULT_FEES: Record<Currency, FeeTable> = {
  EUR: { short: 29, long: 49, assisted: 79 },
  ZAR: { short: 490, long: 850, assisted: 1350 },
  AUD: { short: 49, long: 79, assisted: 129 },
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
