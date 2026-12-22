/** Business settings edited on /admin/settings: prices, receipt details and ad spend. */
import { DEFAULT_FEES, type FeeTable } from "./currency";
import { mutateJson, readJson } from "./jsonfile";
import type { Currency, Seller } from "./types";

export interface AdSpend {
  id: string;
  date: string; // YYYY-MM-DD
  market: Currency; // EUR = Portugal/EU, ZAR = South Africa
  source: string; // matches the utm_source used on the ad links
  amount: number;
  currency: Currency; // the currency the ads were paid in
}

export interface Settings {
  fees: Record<Currency, FeeTable>;
  seller: Omit<Seller, "vatNumber" | "vatRate">;
  vat: Record<Currency, { number: string; rate: number }>;
  adSpend: AdSpend[];
}

const FILE = "settings.json";
const NO_VAT = { number: "", rate: 0 };

function withDefaults(s: Partial<Settings>): Settings {
  return {
    fees: { EUR: { ...DEFAULT_FEES.EUR, ...s.fees?.EUR }, ZAR: { ...DEFAULT_FEES.ZAR, ...s.fees?.ZAR } },
    seller: { legalName: "", address: "", regNo: "", email: "", ...s.seller },
    vat: { EUR: { ...NO_VAT, ...s.vat?.EUR }, ZAR: { ...NO_VAT, ...s.vat?.ZAR } },
    adSpend: s.adSpend ?? [],
  };
}

export async function getSettings(): Promise<Settings> {
  return withDefaults(await readJson<Partial<Settings>>(FILE, {}));
}

export function changeSettings(fn: (s: Settings) => Partial<Settings>): Promise<void> {
  return mutateJson<Partial<Settings>, void>(FILE, {}, (raw) => {
    Object.assign(raw, fn(withDefaults(raw)));
  });
}

export function sellerFor(s: Settings, currency: Currency): Seller {
  const vat = s.vat[currency];
  return { ...s.seller, vatNumber: vat.number, vatRate: vat.number ? vat.rate : 0 };
}

export const MARKET_LABEL: Record<Currency, string> = { EUR: "Portugal / EU", ZAR: "South Africa" };
