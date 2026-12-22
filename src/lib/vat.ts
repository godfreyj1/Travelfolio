/**
 * Which VAT applies to a sale, and the proof of where the customer is.
 * The company is Portuguese, so Portuguese VAT is charged unless the proof
 * supports something else. A sale we can't prove is charged Portuguese VAT and
 * flagged for a person. Which rules apply is set on /admin/settings, because the
 * accountant decides that. Background and sources: docs/VAT.md.
 */
import { countryName, inEu } from "./countries";
import type { CustomerPlace, Order, Payment, Tier, VatCheck, VatDecision, VatTreatment } from "./types";

export const HOME = "PT";

export interface CountryRate { country: string; rate: number; number?: string }

export interface VatSettings {
  number: string; // Portuguese VAT number; empty means no VAT is charged at all
  rate: number;
  automated: Record<Tier, boolean>; // delivered without people, so an "electronic service" in EU rules
  outsideEu: Record<Tier, boolean>; // no Portuguese VAT for customers proven to be outside the EU
  countries: CountryRate[]; // countries whose own VAT we charge (EU One Stop Shop, or South Africa once registered)
  keepYears: number; // full calendar years after the sale that proof is kept
}

export const DEFAULT_VAT: VatSettings = { number: "", rate: 23, automated: { blueprint: false, assisted: false }, outsideEu: { blueprint: true, assisted: true }, countries: [], keepYears: 10 };

export const TREATMENT: Record<VatTreatment, string> = {
  portugal: "Portuguese VAT",
  country: "VAT of the customer's country",
  eu_business: "No VAT: EU business pays it (reverse charge)",
  outside_eu: "No Portuguese VAT: customer outside the EU",
  not_registered: "No VAT: no VAT number in Settings",
};

/** The three things that can prove a country. Two have to agree with what the customer told us. */
export const proofOf = (p?: CustomerPlace) => [
  { what: "Billing address", country: p?.addressCountry },
  { what: "Internet address", country: p?.ipCountry },
  { what: "Card", country: p?.cardCountry },
];
const NEEDED = 2;

export function decideVat(p: CustomerPlace | undefined, tier: Tier, s: VatSettings): VatDecision {
  const make = (treatment: VatTreatment, rate: number, reason: string, review = false): VatDecision =>
    ({ treatment, rate, reason, review, country: p?.country ?? "", decidedAt: new Date().toISOString() });
  if (!s.number) return make("not_registered", 0, "No VAT number was set when this was sold.");
  if (!p) return make("portugal", s.rate, "The customer's country wasn't recorded.", true);
  const where = countryName(p.country);
  if (p.country === HOME) return make("portugal", s.rate, "Customer in Portugal.");
  if (p.business && p.vatCheck?.status === "valid" && inEu(p.vatCheck.country) && p.vatCheck.country !== HOME) {
    return make("eu_business", 0, `EU business. VAT number ${p.vatCheck.number} was valid in the EU's VIES check.`);
  }

  const agree = proofOf(p).filter((x) => x.country === p.country).map((x) => x.what.toLowerCase());
  const proven = agree.length >= NEEDED;
  const proof = proven ? `Shown by: ${agree.join(", ")}.` : `Only ${agree.length} of the ${NEEDED} proofs needed show ${where}.`;
  // Another EU country's VAT is only due on electronic services to private customers.
  const own = inEu(p.country) && (p.business || !s.automated[tier]) ? undefined : s.countries.find((c) => c.country === p.country);
  if (own) return proven ? make("country", own.rate, `VAT of ${where}. ${proof}`) : make("portugal", s.rate, proof, true);
  if (inEu(p.country)) {
    return p.business
      ? make("portugal", s.rate, "EU business, but its VAT number wasn't confirmed.", true)
      : make("portugal", s.rate, `Private customer in ${where}, taxed in Portugal under your settings.`);
  }
  if (!s.outsideEu[tier]) return make("portugal", s.rate, `Customer in ${where}. Your settings charge Portuguese VAT on this product.`, p.business);
  return proven ? make("outside_eu", 0, `Customer in ${where}, outside the EU. ${proof}`) : make("portugal", s.rate, proof, true);
}

/** The decision that applies now: a later correction replaces the first one. */
export const vatOf = (p: Payment): VatDecision | undefined => p.vatFix ?? p.vat;
/** The decision that applied at a moment, so finished days keep their figures. */
export const vatAt = (p: Payment, at: string) => (p.vatFix && p.vatFix.decidedAt <= at ? p.vatFix : p.vat);

// ---- EU VAT numbers ----

const VIES = "https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number";

/** Asks the EU's VIES service. "unknown" when it can't answer, which never counts as valid. */
export async function checkEuVat(raw: string, country: string): Promise<VatCheck> {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const iso = (c: string) => (c === "EL" ? "GR" : c);
  const prefixed = inEu(iso(clean.slice(0, 2)));
  const at = prefixed ? iso(clean.slice(0, 2)) : country;
  const number = prefixed ? clean.slice(2) : clean;
  const base = { number: `${at === "GR" ? "EL" : at}${number}`, country: at, at: new Date().toISOString() };
  try {
    const res = await fetch(VIES, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ countryCode: base.number.slice(0, 2), vatNumber: number }),
    });
    const j = await res.json();
    if (j?.valid === true) return { ...base, status: "valid", name: typeof j.name === "string" ? j.name.slice(0, 200) : undefined };
    return { ...base, status: j?.valid === false && j.userError === "INVALID" ? "invalid" : "unknown" };
  } catch {
    return { ...base, status: "unknown" };
  }
}

// ---- How long proof is kept ----

const UNPAID_DAYS = 7; // Stripe checkouts expire after a day; leave room for late notices

/** Removes location data from checkouts nobody paid, and proof past its keeping time. */
export function tidyPlaces(all: Record<string, Order>, keepYears: number, now = new Date()): void {
  for (const o of Object.values(all)) {
    for (const a of o.attempts ?? []) if (a.place && now.getTime() - Date.parse(a.startedAt) > UNPAID_DAYS * 864e5) delete a.place;
    for (const p of o.payments ?? []) if (p.place && now.getUTCFullYear() - Number(p.paidAt.slice(0, 4)) > keepYears) delete p.place;
  }
}
