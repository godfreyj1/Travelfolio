/**
 * Where the traveller wants to stay: hotel rooms, or one whole apartment or house for the
 * group (the Airbnb kind). A home is priced and searched as one unit, so `rooms` on the
 * request then means bedrooms, and `hotelStars` means one of four levels instead of stars.
 */
import type { BudgetCheckInput, HotelOption } from "./types";

type Stay = Pick<BudgetCheckInput, "stayType" | "rooms">;

/** Orders from before the choice existed have no stay type: they are hotels. */
export const wantsHome = (c: Pick<BudgetCheckInput, "stayType">) => c.stayType === "home";
/** How many units are booked per city: hotel rooms, or one home. */
export const unitsOf = (c: Stay) => (wantsHome(c) ? 1 : c.rooms);

/** Home levels by the number that hotels use for stars. */
export const HOME_LEVEL: Record<number, string> = { 2: "basic level", 3: "standard level", 4: "superior level", 5: "luxury level" };
export const homeLevel = (n: number) => HOME_LEVEL[Math.min(5, Math.max(2, Math.round(n)))];

const COUNT: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** Bedrooms named in a supplier's room name, such as "Two-Bedroom Apartment"; a studio has none. Undefined when it doesn't say. */
export function bedroomsIn(name = ""): number | undefined {
  const m = /\b(\d{1,2}|one|two|three|four|five|six)[\s-]*(?:double |twin )?(?:bedrooms?|br|bdr)\b/i.exec(name);
  return m ? COUNT[m[1].toLowerCase()] ?? Number(m[1]) : /\bstudio\b/i.test(name) ? 0 : undefined;
}

/** What the form starts with, until the traveller sets the bedrooms: two people to each. */
export const bedroomsFor = (people: number) => Math.min(5, Math.max(1, Math.ceil(people / 2)));

/** "3★" for a hotel, "standard level" for a home. */
export const levelText = (h: Pick<HotelOption, "stars" | "home">) => (h.home ? homeLevel(h.stars) : `${h.stars}★`);

/**
 * Our own rough estimate, as a multiple of one hotel room-night at the same level: each extra
 * bedroom costs less than another hotel room, and the cleaning fee is spread over the nights.
 */
export const homeRate = (bedrooms: number, nights: number) =>
  0.9 + 0.45 * (bedrooms - 1) + (0.5 + 0.15 * (bedrooms - 1)) / Math.max(1, nights);
