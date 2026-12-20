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

export function fmt(amount: number, currency: Currency): string {
  return new Intl.NumberFormat(currency === "EUR" ? "en-IE" : "en-ZA", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Planning fee per business case section 4. */
export function planningFee(tier: "blueprint" | "assisted", days: number, currency: Currency): number {
  if (tier === "assisted") return currency === "EUR" ? 79 : 1350;
  if (days <= 7) return currency === "EUR" ? 29 : 490;
  return currency === "EUR" ? 49 : 850;
}

/** FX and fee buffer reserved inside the cap (business case: 5–8%). */
export function bufferRate(currency: Currency): number {
  return currency === "ZAR" ? 0.08 : 0.06;
}
