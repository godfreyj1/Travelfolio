/** The people on a flight booking, as the customer types them in. Checked again by the airline. */
import { z } from "zod";
import { isCountry } from "./countries";
import { addDays } from "./dates";

export const TITLES = ["mr", "ms", "mrs", "miss", "dr"] as const;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(s)) && addDays(s, 0) === s);
const name = z.string().trim().min(1).max(60).regex(/^\p{L}[\p{L}\p{M} '’.-]*$/u);
const TravellerSchema = z.object({
  title: z.enum(TITLES),
  gender: z.enum(["m", "f"]),
  givenName: name,
  familyName: name,
  bornOn: day,
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().transform((s) => s.replace(/[\s().-]/g, "")).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/)).optional(),
  passport: z.object({
    number: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{5,20}$/),
    country: z.string().refine(isCountry),
    expires: day,
  }).optional(),
});
export type Traveller = z.infer<typeof TravellerSchema>;
export type TravellerField = "title" | "gender" | "givenName" | "familyName" | "bornOn" | "email" | "phone" | "passport";

/** `ages`: one per traveller, null for adults, who need their own email and phone. */
export function parseTravellers(raw: unknown, ages: Array<number | null>, passports: boolean, lastDay: string): { list: Traveller[] } | { index: number; field: TravellerField } {
  if (!Array.isArray(raw) || raw.length !== ages.length) return { index: 0, field: "givenName" };
  const list: Traveller[] = [];
  for (const [index, one] of raw.entries()) {
    const r = TravellerSchema.safeParse(one);
    if (!r.success) return { index, field: (r.error.issues[0]?.path[0] as TravellerField) ?? "givenName" };
    if (ages[index] === null && !r.data.email) return { index, field: "email" };
    if (ages[index] === null && !r.data.phone) return { index, field: "phone" };
    if (passports && (!r.data.passport || r.data.passport.expires < lastDay)) return { index, field: "passport" };
    list.push(r.data);
  }
  return { list };
}

/** Whole years on a day. */
export function ageOn(bornOn: string, on: string): number {
  return Number(on.slice(0, 4)) - Number(bornOn.slice(0, 4)) - (on.slice(5) < bornOn.slice(5) ? 1 : 0);
}

/** The first traveller whose age on the last flight isn't the one the price is for, or -1. Airlines price babies and children by that age. */
export const fitsOffer = (ages: Array<number | null>, list: Traveller[], lastDay: string) =>
  list.findIndex((p, i) => (ages[i] === null ? ageOn(p.bornOn, lastDay) < 18 : ageOn(p.bornOn, lastDay) !== ages[i]) || p.bornOn > lastDay);
