/**
 * Google Flights searches for a whole ticket (one-way, return or several cities), filled in
 * with the airports, dates, cabin and travellers.
 *
 * Google has no public documentation for this. The "tfs" value is a base64url protocol buffer;
 * the field numbers are published in the open-source fast-flights package. Checked in a browser
 * on 26 December 2026: one-way and two-city searches open filled in. An address that selects
 * particular flights (/booking) was tried too, but opened Google's empty start page for real
 * flights, so the traveller picks the flight numbers in the list.
 */
import type { Cabin } from "../types";

export interface LinkLeg { from: string; to: string; date: string }

const SEAT: Record<Cabin, number> = { economy: 1, premium_economy: 2, business: 3, first: 4 };

function varint(n: number): number[] {
  const out: number[] = [];
  for (; n > 127; n = Math.floor(n / 128)) out.push((n % 128) | 128);
  return [...out, n];
}
const num = (field: number, value: number) => [...varint(field * 8), ...varint(value)];
const bytes = (field: number, value: number[]) => [...varint(field * 8 + 2), ...varint(value.length), ...value];
const text = (field: number, value: string) => bytes(field, [...Buffer.from(value)]);

export function googleFlightsLink(legs: LinkLeg[], cabin: Cabin, adults: number, childAges: number[]): string {
  const isReturn = legs.length === 2 && legs[0].from === legs[1].to && legs[0].to === legs[1].from;
  const trip = legs.length === 1 ? 2 : isReturn ? 1 : 3;
  const leg = (l: LinkLeg) => bytes(3, [
    ...text(2, l.date),
    ...bytes(13, [...num(1, 1), ...text(2, l.from)]),
    ...bytes(14, [...num(1, 1), ...text(2, l.to)]),
  ]);
  const data = [
    ...num(1, 28), ...num(2, 2),
    ...legs.flatMap(leg),
    ...Array.from({ length: adults }, () => num(8, 1)).flat(),
    ...childAges.flatMap((age) => num(8, age < 2 ? 4 : 2)), // under 2 on a lap
    ...num(9, SEAT[cabin]), ...num(14, 1), ...num(19, trip),
  ];
  return `https://www.google.com/travel/flights/search?tfs=${Buffer.from(data).toString("base64url")}`;
}
