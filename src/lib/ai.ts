/**
 * AI orchestration: turns the chosen plan into a day-by-day itinerary and a
 * first draft of entry/transit notes. Entry notes are always marked for human
 * verification; the reviewer checks them before publishing.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { fmt } from "./currency";
import { findPlace } from "./places";
import type { BlueprintDetails, BudgetCheckInput, DayPlan, EntryNotes, PlanOption } from "./types";

const DraftSchema = z.object({
  days: z.array(z.object({
    day: z.number().int(),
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
Write a realistic day-by-day plan for the trip you are given. Group each day's morning, afternoon and evening by neighbourhood to avoid cross-city transit. Day 1 is arrival and the last day is departure, so keep them light and account for the airport transfer time.
Use only the paid activities listed in the plan; everything else you suggest must be free (walks, parks, markets, viewpoints). List under advanceBooking the activities that day that need tickets bought ahead.
For entry notes, give the traveller's likely passport-validity, visa and airside-transit-visa situation for the destination and any layover hubs, and the local tourist tax. Say plainly when you are not certain; a human researcher verifies these notes against official sources before the traveller sees them.
Shape the free time around the traveller's holiday types and reason for travel (for example quieter romantic evenings for a honeymoon, child-friendly pacing for a family trip). If they arrange their own transport, say which local option suits each day.
Keep each field to one or two sentences.`;

export async function draftItinerary(check: BudgetCheckInput, details: BlueprintDetails, plan: PlanOption): Promise<Draft> {
  if (!process.env.ANTHROPIC_API_KEY) return mockDraft(check, details, plan);

  const client = new Anthropic();
  const city = findPlace(check.destination)?.city ?? check.destination;
  const brief = {
    origin: check.origin, destination: city, departDate: check.departDate, days: check.days,
    travellers: { adults: check.adults, childAges: check.childAges },
    nationality: details.nationality, secondNationality: details.secondNationality,
    flight: { outbound: plan.flight.outbound, inbound: plan.flight.inbound, carrier: plan.flight.carrier },
    hotel: { name: plan.hotel.name, area: plan.hotel.area },
    groundTransport: plan.transfer.label,
    paidActivities: plan.activities.map((a) => ({ title: a.title, hours: a.durationHours, leadTime: a.leadTimeWarning })),
    mobility: details.ground, notes: details.notes,
    holidayTypes: check.holidayTypes, reasonForTravel: check.reason, hotelStarsRequired: check.hotelStars,
  };

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(DraftSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: `Trip brief (JSON):\n${JSON.stringify(brief, null, 2)}` }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    console.error("[ai] no itinerary draft", response.stop_reason);
    return mockDraft(check, details, plan);
  }
  return response.parsed_output;
}

function mockDraft(check: BudgetCheckInput, details: BlueprintDetails, plan: PlanOption): Draft {
  const city = findPlace(check.destination)?.city ?? check.destination;
  const acts = [...plan.activities];
  const days: DayPlan[] = Array.from({ length: check.days }, (_, i) => {
    const day = i + 1;
    if (day === 1) return { day, title: `Arrive in ${city}`, morning: "Flight arrives; airport transfer to hotel.", afternoon: "Check in, short walk around the hotel neighbourhood.", evening: "Early dinner nearby.", advanceBooking: [] };
    if (day === check.days) return { day, title: "Departure", morning: "Check out; leave luggage at the hotel.", afternoon: "Transfer to the airport with a 3-hour buffer before departure.", evening: "Flight home.", advanceBooking: [] };
    const a = acts.shift();
    return {
      day, title: a ? a.title : `Explore ${city}`,
      morning: a ? `${a.title} (pre-booked).` : "Free neighbourhood walk.",
      afternoon: "Markets, parks and viewpoints in the same area.",
      evening: "Dinner in the neighbourhood.",
      advanceBooking: a ? [a.title] : [],
    };
  });
  return {
    days,
    entry: {
      passportValidity: "To be verified by our researcher: most countries require 3–6 months' validity beyond your return date.",
      visa: `To be verified by our researcher for ${details.nationality} passport holders.`,
      transit: "To be verified by our researcher for each layover airport on your route.",
      touristTax: plan.hotel.taxesPerNight > 0 ? `Included in the lodging line (${fmt(plan.hotel.taxesPerNight, check.currency)} per room per night, paid at the property).` : "None expected; to be confirmed.",
    },
  };
}
