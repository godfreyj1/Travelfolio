import { z } from "zod";
import { isCountry } from "./countries";
import { CURRENCIES } from "./currency";
import { addDays, normalizeCheck } from "./trip";
import type { BudgetCheckInput } from "./types";

const cabin = z.enum(["economy", "premium_economy", "business", "first"]);
/** A day that exists: not 30 February. */
const realDay = (s: string) => !Number.isNaN(Date.parse(s)) && addDays(s, 0) === s;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date").refine(realDay, "Choose a valid date");

export const DATE_RANGE = "Choose a departure date from today up to two years ahead";
/** One day of room at the start, because it can still be yesterday where the visitor lives. */
export function dateOutOfRange(day: string, now = new Date()): boolean {
  const utc = now.toISOString().slice(0, 10);
  return day < addDays(utc, -1) || day > addDays(utc, 2 * 366);
}
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 10:00");

/** A place from the worldwide list (src/lib/world.ts). */
const place = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,60}$/, "Choose a city from the list");

export const BudgetCheckSchema = z.object({
  origin: place,
  destination: place.optional(),
  tripType: z.enum(["single", "multi", "country"]).default("single"),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional(),
  stops: z.array(z.object({ code: place, nights: z.coerce.number().int().min(1).max(30) })).max(5).default([]),
  flightPattern: z.enum(["return", "open_jaw", "multi_city"]).default("open_jaw"),
  extras: z.object({ insurance: z.boolean().default(false), dailySpend: z.boolean().default(false), seats: z.boolean().default(false) })
    .default({ insurance: false, dailySpend: false, seats: false }),
  ownFlights: z.boolean().optional(),
  carHire: z.object({
    pickupCity: place, pickupAt: z.enum(["airport", "city"]), pickupDate: isoDate, pickupTime: hhmm,
    dropoffCity: place, dropoffAt: z.enum(["airport", "city"]), dropoffDate: isoDate, dropoffTime: hhmm,
    carClass: z.enum(["mini", "economy", "compact", "intermediate", "suv", "premium", "van"]),
    transmission: z.enum(["automatic", "manual"]),
    driverAge: z.coerce.number().int().min(18).max(99),
    extras: z.object({
      childSeats: z.coerce.number().int().min(0).max(4).default(0), gps: z.boolean().default(false),
      additionalDriver: z.boolean().default(false), fullCover: z.boolean().default(false),
    }).default({ childSeats: 0, gps: false, additionalDriver: false, fullCover: false }),
  }).optional(),
  departDate: isoDate,
  days: z.coerce.number().int().min(0).max(60).default(0), // computed from the stops for multi-city trips
  flexDays: z.coerce.number().int().min(0).max(7).default(0),
  cabin,
  returnCabin: cabin.optional(),
  adults: z.coerce.number().int().min(1).max(9),
  childAges: z.array(z.coerce.number().int().min(0).max(17)).max(8).default([]),
  rooms: z.coerce.number().int().min(1).max(5),
  budget: z.coerce.number().positive().max(10_000_000),
  currency: z.enum(CURRENCIES),
  stayType: z.enum(["hotel", "home"]).default("hotel"),
  hotelStars: z.coerce.number().int().min(2).max(5).default(3),
  routing: z.enum(["direct", "flexible"]).default("flexible"),
  holidayTypes: z.array(z.enum(["cultural", "beach", "city", "adventure", "nature", "food", "family", "relaxation"])).max(8).default([]),
  reason: z.enum(["holiday", "honeymoon", "anniversary", "birthday", "family", "friends", "solo", "business_leisure", "event", "other"]).default("holiday"),
});

const blank = (max: number) => z.string().trim().max(max).transform((s) => s || undefined).optional();
export const BillingSchema = z.object({ name: blank(120), taxNumber: blank(30), address: blank(300), country: blank(60) });

export const DetailsSchema = z.object({
  email: z.string().email(),
  name: z.string().trim().min(1).max(120),
  nationality: z.string().trim().min(2).max(60),
  secondNationality: z.string().trim().max(60).optional(),
  bags: z.coerce.number().int().min(0).max(2).transform((n) => n as 0 | 1 | 2),
  fareFlex: z.enum(["nonrefundable", "changeable"]),
  maxStops: z.coerce.number().int().min(0).max(2).transform((n) => n as 0 | 1 | 2),
  minLayoverHours: z.coerce.number().min(1).max(6),
  neighbourhood: z.enum(["central", "rail", "any"]),
  ground: z.array(z.enum(["public", "private_transfer", "rental_car", "step_free", "self"])).default(["public"]),
  priority: z.enum(["cabin", "hotel", "sightseeing"]),
  notes: z.string().max(2000).optional(),
  billing: BillingSchema.optional(),
  country: z.string("Choose the country you live in").refine(isCountry, "Choose the country you live in"),
  business: z.boolean().optional(),
  phone: z.string().trim().regex(/^\+[1-9][\d ()-]{6,20}$/, "Enter your phone number with the country code, such as +351, +27, +61 or +55").optional(),
  callTime: z.enum(["any", "morning", "afternoon", "evening", "weekend"]).optional(),
}).refine((d) => !d.business || d.billing?.taxNumber, "Enter your company's VAT or tax number, or untick the business box");

/** Validates and normalises a trip search. Returns an error message when invalid. */
export function parseCheck(body: unknown): { check: BudgetCheckInput } | { error: string } {
  const parsed = BudgetCheckSchema.safeParse(body);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: i ? `${i.path.join(".")}: ${i.message}` : "Invalid input" };
  }
  const d = parsed.data;
  if (dateOutOfRange(d.departDate)) return { error: DATE_RANGE };
  if (d.tripType === "single" && !d.destination) return { error: "Choose a destination" };
  if (d.tripType !== "multi" && d.days < 2) return { error: "Trips need to be at least 2 days" };
  if (d.stops.reduce((a, s) => a + s.nights, 0) > 59) return { error: "Trips can be up to 60 days" };
  if (d.tripType === "multi" && d.stops.length < 2) return { error: "Add at least two cities" };
  if (d.tripType === "country" && !d.country && !d.stops.length) return { error: "Choose a country" };
  if (d.carHire) {
    const c = d.carHire;
    if (`${c.dropoffDate}T${c.dropoffTime}` <= `${c.pickupDate}T${c.pickupTime}`) return { error: "Car drop-off must be after pick-up" };
    if (c.pickupDate < d.departDate) return { error: "Car pick-up can't be before your trip starts" };
  }
  try {
    return { check: normalizeCheck({ ...d, destination: d.destination ?? d.stops[0]?.code ?? "" }) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
