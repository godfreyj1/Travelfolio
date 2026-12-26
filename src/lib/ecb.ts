/** Exchange rates from the European Central Bank, which Portuguese VAT law accepts for sales in other currencies (CIVA art. 16). */
import { setBankRates } from "./currency";

const RATES = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml";

export interface EuroRate { date: string; perEuro: number } // units of the currency for 1 euro

/** The latest rate published on or before `date`. The bank doesn't publish at weekends, so it can be a few days older. */
export function rateOn(xml: string, currency: string, date: string): EuroRate {
  let best: EuroRate | undefined;
  for (const [, day, body] of xml.matchAll(/<Cube time=["'](\d{4}-\d{2}-\d{2})["']>([\s\S]*?)<\/Cube>/g)) {
    if (day > date || (best && day < best.date)) continue;
    const perEuro = Number(new RegExp(`currency=["']${currency}["'] rate=["']([\\d.]+)["']`).exec(body)?.[1]);
    if (perEuro > 0) best = { date: day, perEuro };
  }
  if (!best || Date.parse(date) - Date.parse(best.date) > 7 * 86_400_000) throw new Error(`The European Central Bank has no ${currency} rate for ${date}.`);
  return best;
}

/** Downloads the last 90 days once, then answers from it. */
export function ecbRates(): (currency: string, date: string) => Promise<EuroRate> {
  let xml: Promise<string> | undefined;
  return async (currency, date) => {
    xml ??= fetch(RATES, { signal: AbortSignal.timeout(20_000) }).then((r) => {
      if (!r.ok) throw new Error(`The European Central Bank's exchange rates didn't load (${r.status}).`);
      return r.text();
    });
    return rateOn(await xml, currency, date);
  };
}

/** Every currency we sell in or get quotes in. */
const QUOTED = ["USD", "GBP", "ZAR", "AUD", "BRL"];

/** Fetches today's rates for the estimates. When the bank can't be reached, the earlier rates stay. */
export async function refreshRates(day = new Date().toISOString().slice(0, 10)): Promise<void> {
  const rateFor = ecbRates();
  const found = await Promise.all(QUOTED.map(async (c) => [c, (await rateFor(c, day)).perEuro] as const));
  setBankRates(Object.fromEntries(found));
}
