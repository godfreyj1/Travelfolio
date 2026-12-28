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

/** "3★" for a hotel, "standard level" for a home. */
export const levelText = (h: Pick<HotelOption, "stars" | "home">) => (h.home ? homeLevel(h.stars) : `${h.stars}★`);

/**
 * Our own rough estimate, as a multiple of one hotel room-night at the same level: each extra
 * bedroom costs less than another hotel room, and the cleaning fee is spread over the nights.
 */
export const homeRate = (bedrooms: number, nights: number) =>
  0.9 + 0.45 * (bedrooms - 1) + (0.5 + 0.15 * (bedrooms - 1)) / Math.max(1, nights);
