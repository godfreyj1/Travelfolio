/**
 * Hire-car estimate. Rough EUR placeholders until a car-hire broker API
 * (e.g. a Rentalcars or DiscoverCars partner feed) is connected.
 */
import { convert } from "../currency";
import { findPlace, SEASON_FACTOR, seasonOf } from "../places";
import type { CarClass, CarHire, CarOption, Currency } from "../types";
import { carSearchLink } from "./links";

export const CAR_CLASS_LABEL: Record<CarClass, string> = {
  mini: "Mini (e.g. Fiat 500)", economy: "Economy (e.g. VW Polo)", compact: "Compact (e.g. VW Golf)",
  intermediate: "Intermediate (e.g. Toyota Corolla)", suv: "SUV (e.g. Nissan Qashqai)", premium: "Premium (e.g. BMW 5 Series)", van: "People carrier (7–9 seats)",
};
const DAILY_EUR: Record<CarClass, number> = { mini: 25, economy: 30, compact: 38, intermediate: 48, suv: 65, premium: 95, van: 90 };
const COUNTRY_FACTOR: Record<string, number> = { ZA: 0.75, TH: 0.8, BR: 0.8, PT: 0.9, ES: 0.9, TR: 0.85, MU: 0.9, JP: 1.2, US: 1.1, GB: 1.1, FR: 1.05, IT: 1.0, NL: 1.1, AE: 0.95 };
/** Countries where automatic is the norm (no surcharge). */
const AUTO_NORM = ["US", "JP", "AE", "SG"];

export function carDays(c: CarHire): number {
  const a = Date.parse(`${c.pickupDate}T${c.pickupTime}:00Z`);
  const b = Date.parse(`${c.dropoffDate}T${c.dropoffTime}:00Z`);
  // Rental days are charged per 24 hours, with about an hour's grace.
  return Math.max(1, Math.ceil((b - a - 59 * 60_000) / 86_400_000));
}

export function estimateCar(c: CarHire, currency: Currency): CarOption {
  const from = findPlace(c.pickupCity);
  const to = findPlace(c.dropoffCity);
  const country = from?.country ?? "";
  const days = carDays(c);
  const season = SEASON_FACTOR[seasonOf(country, c.pickupDate)].hotel;
  const rate = DAILY_EUR[c.carClass] * (COUNTRY_FACTOR[country] ?? 1) * season * (c.transmission === "automatic" && !AUTO_NORM.includes(country) ? 1.2 : 1);
  const parts: Array<[string, number]> = [[`${days} day${days > 1 ? "s" : ""} × ${CAR_CLASS_LABEL[c.carClass].split(" (")[0]}, ${c.transmission}`, rate * days]];
  if (c.pickupAt === "airport" || c.dropoffAt === "airport") parts.push(["Airport location fee", rate * days * 0.1]);
  if (c.pickupCity !== c.dropoffCity) parts.push([to && from && to.country !== from.country ? "One-way fee (cross-border)" : "One-way fee", to && from && to.country !== from.country ? 250 : 60]);
  if (c.driverAge < 25) parts.push(["Young driver fee", 12 * days]);
  if (c.extras.childSeats) parts.push([`${c.extras.childSeats} child seat${c.extras.childSeats > 1 ? "s" : ""}`, Math.min(70, 8 * days) * c.extras.childSeats]);
  if (c.extras.gps) parts.push(["GPS", Math.min(60, 8 * days)]);
  if (c.extras.additionalDriver) parts.push(["Additional driver", Math.min(80, 8 * days)]);
  if (c.extras.fullCover) parts.push(["Zero-excess cover", 18 * days]);
  parts.push(["Fuel & tolls allowance", 15 * days * (COUNTRY_FACTOR[country] ?? 1)]);
  const priced = parts.map(([l, v]) => [l, convert(v, currency)] as const);
  const where = (code: string, at: string) => `${findPlace(code)?.city ?? code} ${at === "airport" ? "airport" : "city centre"}`;
  return {
    label: `${CAR_CLASS_LABEL[c.carClass]}, ${c.transmission}: ${where(c.pickupCity, c.pickupAt)} ${c.pickupDate} ${c.pickupTime} → ${where(c.dropoffCity, c.dropoffAt)} ${c.dropoffDate} ${c.dropoffTime}`,
    days,
    price: priced.reduce((s, [, v]) => s + v, 0),
    breakdown: priced.map(([l, v]) => `${l} ${v}`).join(" · "),
    bookingUrl: carSearchLink(from?.city ?? c.pickupCity, to?.city ?? c.dropoffCity),
    source: "estimate",
  };
}
