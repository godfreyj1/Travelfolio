/** Business settings edited on /admin/settings: prices, receipt details and ad spend. */
import { CURRENCIES, DEFAULT_FEES, type FeeTable } from "./currency";
import { mutateJson, readJson } from "./jsonfile";
import { DEFAULT_PRIMAVERA, type PrimaveraSettings } from "./primavera-settings";
import type { Currency, Seller } from "./types";
import { DEFAULT_VAT, type VatSettings } from "./vat";

export interface AdSpend {
  id: string;
  date: string; // YYYY-MM-DD
  market: Currency; // EUR = Portugal/EU, ZAR = South Africa, AUD = Australia, BRL = Brazil
  source: string; // matches the utm_source used on the ad links
  amount: number;
  currency: Currency; // the currency the ads were paid in
}

export interface Settings {
  fees: Record<Currency, FeeTable>;
  sellAssisted: boolean; // off until the call centre agreement is signed; bookings already sold carry on
  seller: Omit<Seller, "vatNumber" | "vatRate">;
  vat: VatSettings;
  primavera: PrimaveraSettings;
  adSpend: AdSpend[];
}

const FILE = "settings.json";

function withDefaults(s: Partial<Settings>): Settings {
  return {
    fees: Object.fromEntries(CURRENCIES.map((c) => [c, { ...DEFAULT_FEES[c], ...s.fees?.[c] }])) as Settings["fees"],
    sellAssisted: s.sellAssisted ?? false,
    seller: { legalName: "", address: "", regNo: "", email: "", ...s.seller },
    vat: { ...DEFAULT_VAT, ...s.vat, automated: { ...DEFAULT_VAT.automated, ...s.vat?.automated }, outsideEu: { ...DEFAULT_VAT.outsideEu, ...s.vat?.outsideEu } },
    primavera: { ...DEFAULT_PRIMAVERA, ...s.primavera },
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

export const sellerNow = (s: Settings): Seller => ({ ...s.seller, vatNumber: s.vat.number, vatRate: s.vat.number ? s.vat.rate : 0 });

export const MARKET_LABEL: Record<Currency, string> = { EUR: "Portugal / EU", ZAR: "South Africa", AUD: "Australia", BRL: "Brazil" };
