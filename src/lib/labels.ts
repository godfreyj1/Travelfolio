import { plain, type Translate } from "./i18n";
import type { HolidayType, TravelReason } from "./types";

export const HOLIDAY_TYPES: Array<[HolidayType, string]> = [
  ["cultural", "Cultural & history"], ["beach", "Beach"], ["city", "City break"], ["nature", "Nature & wildlife"],
  ["adventure", "Adventure"], ["food", "Food & wine"], ["family", "Family fun"], ["relaxation", "Rest & relaxation"],
];

export const REASONS: Array<[TravelReason, string]> = [
  ["holiday", "General holiday"], ["honeymoon", "Honeymoon"], ["anniversary", "Anniversary"], ["birthday", "Birthday"],
  ["family", "Family holiday"], ["friends", "Trip with friends"], ["solo", "Solo trip"], ["business_leisure", "Business + leisure"],
  ["event", "Event, festival or sport"], ["other", "Something else"],
];

export const label = <T extends string>(list: Array<[T, string]>, v: T, t: Translate = plain) => t(list.find(([k]) => k === v)?.[1] ?? v);
