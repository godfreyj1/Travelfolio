/**
 * AI orchestration: turns the chosen plan into a day-by-day itinerary and a
 * first draft of entry/transit notes. Entry notes are always marked for human
 * verification; the Blueprint labels them as guidance to confirm with official sources.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { fmt } from "./currency";
import { asLang, type Lang } from "./i18n";
import { findPlace } from "./world";
import { homeLevel, wantsHome } from "./stay";
import { addDays } from "./trip";
import type { BlueprintDetails, BudgetCheckInput, DayPlan, EntryNotes, PlanOption } from "./types";

const DraftSchema = z.object({
  days: z.array(z.object({
    day: z.number().int(),
    city: z.string(),
    title: z.string(),
    morning: z.string(),
    afternoon: z.string(),
    evening: z.string(),
    advanceBooking: z.array(z.string()),
  })),
  entry: z.object({
    passportValidity: z.string(),
    visa: z.string(),
    transit: z.string(),
    touristTax: z.string(),
  }),
});

export interface Draft { days: DayPlan[]; entry: EntryNotes }

const SYSTEM = `You are the itinerary planner for Travelfolio, a travel planning service that builds trips under a hard budget.
Write a realistic day-by-day plan for the trip you are given. The trip may visit several cities in order; set each day's city, and on travel days between cities plan around the train or flight given in the brief. Group each day's morning, afternoon and evening by neighbourhood to avoid cross-city transit. Day 1 is arrival and the last day is departure, so keep them light and account for the airport transfer time.
Use only the paid activities listed in the plan; everything else you suggest must be free (walks, parks, markets, viewpoints). List under advanceBooking the activities that day that need tickets bought ahead.
Activities called "Guided walking tour", "Main museum or landmark", "Local food tour" or "Guided day trip nearby" are budget allowances: name a well-known real one in or near that city that fits, and say it is a suggestion to confirm. If you are not sure one exists, keep the general name.
For entry notes, give the traveller's likely passport-validity, visa and airside-transit-visa situation for the destination and any layover hubs, and the local tourist tax. Say plainly when you are not certain; the traveller is told to confirm these notes with official sources.
Shape the free time around the traveller's holiday types and reason for travel (for example quieter romantic evenings for a honeymoon, child-friendly pacing for a family trip). If they arrange their own transport, say which local option suits each day. If they have a hire car, plan the pick-up and drop-off days around it and suggest drives that suit it.
Keep each field to one or two sentences.`;

const IN_LANGUAGE: Record<Lang, string> = {
  en: "",
  pt: `\nWrite every text in European Portuguese (Portugal, current spelling), never Brazilian Portuguese: for example "comboio", "autocarro", "pequeno-almoço", "casa de banho". Address the traveller formally (o seu, pode). Give city names in Portuguese (Tóquio, Londres). Titles under advanceBooking and names of sights may stay as they are usually written in Portugal.`,
  br: `\nWrite every text in Brazilian Portuguese (current spelling), never European Portuguese: for example "trem", "ônibus", "café da manhã", "banheiro". Address the traveller as "você". Give city names as Brazilians write them (Tóquio, Londres, Amsterdã). Titles under advanceBooking and names of sights may stay as they are usually written in Brazil.`,
};

export async function draftItinerary(check: BudgetCheckInput, details: BlueprintDetails, plan: PlanOption, lang?: Lang): Promise<Draft> {
  if (!process.env.ANTHROPIC_API_KEY) return basicDraft(check, details, plan);

  const client = new Anthropic();
  const brief = {
    origin: check.origin, departDate: check.departDate, days: check.days,
    cities: plan.hotels.map((h) => ({ city: h.city, checkin: h.checkin, nights: h.nights, stayArea: h.area })),
    flightPattern: check.flightPattern,
    flights: check.ownFlights ? [`Already booked by the traveller and not known to us: lands ${check.departDate}, flies home ${addDays(check.departDate, check.days - 1)}. Never name an airline or a time.`] : plan.flight.legs.map((l) => l.summary),
    betweenCities: plan.hops.map((h) => ({ label: h.label, date: h.date, minutes: h.minutes })),
    travellers: { adults: check.adults, childAges: check.childAges },
    nationality: details.nationality, secondNationality: details.secondNationality,
    groundTransport: plan.transfer.label,
    hireCar: plan.car?.label,
    paidActivities: plan.activities.map((a) => ({ title: a.title, city: a.city, hours: a.durationHours, leadTime: a.leadTimeWarning })),
    mobility: details.ground, notes: details.notes,
    holidayTypes: check.holidayTypes, reasonForTravel: check.reason,
    accommodation: wantsHome(check) ? `one whole apartment or house for the group, ${check.rooms} bedroom(s), ${homeLevel(check.hotelStars)}; no reception, so never call it a hotel` : `${check.hotelStars}-star hotel`,
  };

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(DraftSchema) },
    system: SYSTEM + IN_LANGUAGE[asLang(lang)],
    messages: [{ role: "user", content: `Trip brief (JSON):\n${JSON.stringify(brief, null, 2)}` }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    console.error("[ai] no itinerary draft", response.stop_reason);
    return basicDraft(check, details, plan);
  }
  return response.parsed_output;
}

/** The plan without AI: used when there is no key, when the AI declines, and for the public sample. */
export function basicDraft(check: BudgetCheckInput, details: BlueprintDetails, plan: PlanOption): Draft {
  const acts = [...plan.activities];
  const home = wantsHome(check);
  // Which city each day is spent in, from the hotel check-ins.
  const cityOn = (day: number) => {
    const date = addDays(check.departDate, day - 1);
    return [...plan.hotels].reverse().find((h) => h.checkin <= date) ?? plan.hotels[0];
  };
  const days: DayPlan[] = Array.from({ length: check.days }, (_, i) => {
    const day = i + 1;
    const h = cityOn(day);
    const city = h.city;
    const date = addDays(check.departDate, day - 1);
    const landsLater = plan.hotels[0].checkin > check.departDate;
    if (day === 1 && landsLater) return { day, city, title: `Fly to ${city}`, morning: "Check in at the airport about 3 hours before departure.", afternoon: "Long-haul flight; rest on board.", evening: `Overnight on the plane. No ${home ? "place to stay" : "hotel"} needed tonight.`, advanceBooking: [] };
    if ((day === 1 && !landsLater) || (landsLater && date === plan.hotels[0].checkin)) return { day, city, title: `Arrive in ${city}`, morning: `Flight arrives; airport transfer to ${home ? "your apartment or house" : "hotel"}.`, afternoon: `${home ? "Collect the keys" : "Check in"}, short walk around the ${home ? "" : "hotel "}neighbourhood.`, evening: "Early dinner nearby.", advanceBooking: [] };
    if (day === check.days) return { day, city: cityOn(day - 1).city, title: "Departure", morning: home ? "Check out; ask the host where to leave luggage." : "Check out; leave luggage at the hotel.", afternoon: "Transfer to the airport with a 3-hour buffer before departure.", evening: "Flight home.", advanceBooking: [] };
    const prev = cityOn(day - 1).city;
    if (prev !== city) {
      const hop = plan.hops.find((x) => findPlace(x.to)?.city === city);
      const leg = plan.flight.legs.find((l) => findPlace(l.to)?.city === city || l.to === findPlace(check.stops.find((s) => findPlace(s.code)?.city === city)?.code ?? "")?.airportCode);
      return { day, city, title: `${prev} → ${city}`, morning: `Check out and travel to ${city}${hop ? ` (${hop.label}, about ${Math.round(hop.minutes / 60)}h)` : leg ? ` (${leg.summary})` : ""}.`, afternoon: home ? "Collect the keys and walk around the neighbourhood." : `Check in and walk the area around your ${city} hotel.`, evening: home ? "Dinner in the neighbourhood." : "Dinner near the hotel.", advanceBooking: hop ? [hop.label] : [] };
    }
    const ai = acts.findIndex((x) => x.city === city);
    const a = ai >= 0 ? acts.splice(ai, 1)[0] : undefined;
    return {
      day, city, title: a ? a.title : `Explore ${city}`,
      morning: a ? `${a.title} (pre-booked).` : "Free neighbourhood walk.",
      afternoon: "Markets, parks and viewpoints in the same area.",
      evening: "Dinner in the neighbourhood.",
      advanceBooking: a ? [a.title] : [],
    };
  });
  const tax = plan.hotels.find((x) => x.taxesPerNight > 0);
  return {
    days,
    entry: {
      passportValidity: "Most countries require 3–6 months' validity beyond your return date. Confirm with the destination's official government site.",
      visa: `Check the visa rules for ${details.nationality} passport holders on the destination's official government site before booking.`,
      transit: "Check airside-transit rules for each layover airport with your airline before booking.",
      touristTax: tax ? `Included in the lodging line (for example ${fmt(tax.taxesPerNight, check.currency)} ${home ? "" : "per room "}per night in ${tax.city}, paid at the property).` : "None expected; to be confirmed.",
    },
  };
}
