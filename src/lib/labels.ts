import { plain, type Translate } from "./i18n";
import type { Cabin, CarClass, HolidayType, TravelReason } from "./types";

/** From lowest to highest. */
export const CABINS: Cabin[] = ["economy", "premium_economy", "business", "first"];
export const CABIN_LABEL: Record<Cabin, string> = {
  economy: "Economy", premium_economy: "Premium Economy", business: "Business", first: "First",
};

export const HOLIDAY_TYPES: Array<[HolidayType, string]> = [
  ["cultural", "Cultural & history"], ["beach", "Beach"], ["city", "City break"], ["nature", "Nature & wildlife"],
  ["adventure", "Adventure"], ["food", "Food & wine"], ["family", "Family fun"], ["relaxation", "Rest & relaxation"],
];

export const REASONS: Array<[TravelReason, string]> = [
  ["holiday", "General holiday"], ["honeymoon", "Honeymoon"], ["anniversary", "Anniversary"], ["birthday", "Birthday"],
  ["family", "Family holiday"], ["friends", "Trip with friends"], ["solo", "Solo trip"], ["business_leisure", "Business + leisure"],
  ["event", "Event, festival or sport"], ["other", "Something else"],
];

export const CAR_CLASS_LABEL: Record<CarClass, string> = {
  mini: "Mini (e.g. Fiat 500)", economy: "Economy (e.g. VW Polo)", compact: "Compact (e.g. VW Golf)",
  intermediate: "Intermediate (e.g. Toyota Corolla)", suv: "SUV (e.g. Nissan Qashqai)", premium: "Premium (e.g. BMW 5 Series)", van: "People carrier (7–9 seats)",
};

export const label = <T extends string>(list: Array<[T, string]>, v: T, t: Translate = plain) => t(list.find(([k]) => k === v)?.[1] ?? v);
