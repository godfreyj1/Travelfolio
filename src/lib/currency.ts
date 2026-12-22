import type { Lang } from "./i18n";
import type { Currency } from "./types";

/**
 * EUR per 1 unit of currency. Providers usually quote in EUR/USD; we convert
 * into the traveller's currency. Set FX_EUR_ZAR in env to override; a live FX
 * feed can replace this later.
 */
export function eurTo(currency: Currency): number {
  if (currency === "EUR") return 1;
  const env = Number(process.env.FX_EUR_ZAR);
  return Number.isFinite(env) && env > 0 ? env : 20; // placeholder rate, verify
}

export function convert(amountEur: number, to: Currency): number {
  return Math.round(amountEur * eurTo(to));
}

export function toEur(amount: number, from: Currency): number {
  return amount / eurTo(from);
}

/** Rand always looks the way South Africans write it; euros follow the page's language. */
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

/** Planning fees per business case section 4. The admin settings page can change them. */
export const DEFAULT_FEES: Record<Currency, FeeTable> = {
  EUR: { short: 29, long: 49, assisted: 79 },
  ZAR: { short: 490, long: 850, assisted: 1350 },
};

export function planningFee(tier: "blueprint" | "assisted", days: number, currency: Currency, fees = DEFAULT_FEES): number {
  const t = fees[currency];
  if (tier === "assisted") return t.assisted;
  return days <= 7 ? t.short : t.long;
}

/** FX and fee buffer reserved inside the cap (business case: 5–8%). */
export function bufferRate(currency: Currency): number {
  return currency === "ZAR" ? 0.08 : 0.06;
}
