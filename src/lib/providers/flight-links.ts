/** The one place that decides where a flight's links go, so every part of the Blueprint sends the traveller to the same page. */
import type { BudgetCheckInput, FlightLeg, FlightOption } from "../types";
import { googleFlightsLink, type LinkLeg } from "./google-flights";
import { flightSearchLink, legSearchLink } from "./links";

/** seller is set when the link opens the airline's own site instead of a search. */
export interface FlightLink { url: string; legs: FlightLeg[]; seller?: string }

/** Flights from our supplier's test mode. No airline sells them, so no search can find them. */
export const isTestFlight = (f: FlightOption) => f.source.endsWith("-test");

/** The airports the flights really use (Narita), not the city code we searched with (TYO). */
const linkLeg = (l: FlightLeg): LinkLeg => ({
  from: l.flights?.[0]?.from ?? l.from, to: l.flights?.[l.flights.length - 1]?.to ?? l.to, date: l.times.date,
});

/** One link per ticket. Legs in different cabins are separate tickets, and so are those the supplier sells apart. */
export function flightLinks(check: Pick<BudgetCheckInput, "adults" | "childAges">, f: FlightOption): FlightLink[] {
  if (f.tickets?.length) return f.tickets.map((x) => ({ url: x.url, seller: x.seller, legs: x.legs.map((i) => f.legs[i]) }));
  const oneTicket = !f.separate && f.legs.every((l) => l.cabin === f.legs[0].cabin);
  const tickets = oneTicket ? [f.legs] : f.legs.map((l) => [l]);
  if (f.legs.some((l) => !l.flights?.length)) {
    // Estimates only know the city. Google fills one-way and return searches from text, but not several cities.
    const isReturn = oneTicket && f.legs.length === 2 && f.legs[0].from === f.legs[1].to && f.legs[0].to === f.legs[1].from;
    if (isReturn) return [{ url: flightSearchLink(f.legs[0].from, f.legs[0].to, f.legs[0].times.date, f.legs[1].times.date, f.legs[0].cabin, check.adults), legs: f.legs }];
    return f.legs.map((l) => ({ url: legSearchLink(l.from, l.to, l.times.date, l.cabin, check.adults), legs: [l] }));
  }
  return tickets.map((legs) => ({ url: googleFlightsLink(legs.map(linkLeg), legs[0].cabin, check.adults, check.childAges), legs }));
}
