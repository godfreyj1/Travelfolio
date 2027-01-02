/** What every flight supplier's answer is turned into, once its flights are named. */
import type { FlightLeg, FlightSegment, LegTimes } from "../types";
import { findPlace } from "../world";
import type { Slice } from "./types";

const asUtc = (local: string) => Date.parse(`${local.slice(0, 16)}Z`);

function describe(flights: FlightSegment[]): string {
  const stops = flights.length - 1;
  return `${[flights[0].from, ...flights.map((f) => f.to)].join(" → ")}, ${stops === 0 ? "nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}`;
}

/** Where a trip from a smaller city connects in the traveller's own country, on the way out or back. */
function homeConnection(flights: FlightSegment[], s: Slice, home: string): { via?: string } {
  if (flights.length < 2) return {};
  const code = s.from === home ? flights[0].to : s.to === home ? flights[flights.length - 1].from : "";
  const place = findPlace(code);
  return place && place.country === findPlace(home)?.country ? { via: place.code } : {};
}

/** Connection times compare two local times at the same airport. */
function times(flights: FlightSegment[]): LegTimes {
  const first = flights[0];
  const last = flights[flights.length - 1];
  const conns = flights.slice(1).map((f, i) => Math.round((asUtc(f.departAt) - asUtc(flights[i].arriveAt)) / 60000));
  return {
    date: first.departAt.slice(0, 10),
    depart: first.departAt.slice(11, 16),
    arrive: last.arriveAt.slice(11, 16),
    arriveDayOffset: Math.round((Date.parse(last.arriveAt.slice(0, 10)) - Date.parse(first.departAt.slice(0, 10))) / 86400000),
    stops: flights.length - 1,
    minConnectionMinutes: conns.length ? Math.min(...conns) : undefined,
  };
}

export const legOf = (flights: FlightSegment[], s: Slice, home: string, extra = ""): FlightLeg => ({
  from: s.from, to: s.to, cabin: s.cabin, summary: `${describe(flights)}${extra}`, times: times(flights), ...homeConnection(flights, s, home), flights,
});

/** The same flights on the same days have the same key. */
export const flightKey = (flights: FlightSegment[] = []) => flights.map((f) => `${f.flightNumber}@${f.departAt}`).join("+");
