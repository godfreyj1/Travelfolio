import { z } from "zod";

const cabin = z.enum(["economy", "premium_economy", "business", "first"]);
const iata = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter airport or city code");

export const BudgetCheckSchema = z.object({
  origin: iata,
  destination: iata,
  departDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.coerce.number().int().min(2).max(60),
  flexDays: z.coerce.number().int().min(0).max(7).default(0),
  cabin,
  returnCabin: cabin.optional(),
  adults: z.coerce.number().int().min(1).max(9),
  childAges: z.array(z.coerce.number().int().min(0).max(17)).max(8).default([]),
  rooms: z.coerce.number().int().min(1).max(5),
  budget: z.coerce.number().positive().max(10_000_000),
  currency: z.enum(["EUR", "ZAR"]),
  hotelStars: z.coerce.number().int().min(2).max(5).default(3),
  routing: z.enum(["direct", "flexible"]).default("flexible"),
  holidayTypes: z.array(z.enum(["cultural", "beach", "city", "adventure", "nature", "food", "family", "relaxation"])).max(8).default([]),
  reason: z.enum(["holiday", "honeymoon", "anniversary", "birthday", "family", "friends", "solo", "business_leisure", "event", "other"]).default("holiday"),
});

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
});
