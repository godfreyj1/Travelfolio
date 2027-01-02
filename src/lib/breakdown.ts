/** What each amount in the Blueprint is made of, with a link for each part that can be booked. */
import { extrasFor, peopleIn, transportParts } from "./costs";
import type { Translate } from "./i18n";
import { flightLinks, isTestFlight, type FlightLink } from "./providers/flight-links";
import { HOP_LINK_TEXT, hopMinutes, hopUrl } from "./providers/hop-links";
import { stationsLink, transitLink } from "./providers/links";
import { levelText } from "./stay";
import { airportOf } from "./trip";
import type { BudgetCheckInput, CostPart, FlightLeg, FlightOption, HotelOption, PlanLine, PlanOption } from "./types";
import { findPlace, searchName } from "./world";

export interface Item { label: string; note?: string; amount?: number; link?: { text: string; url: string } }
interface Words { t: Translate; say: (stored: string) => string; money: (n: number) => string }

const cityName = (code: string, t: Translate) => t(findPlace(code)?.city ?? code);
export const flightNumbers = (legs: FlightLeg[]) => legs.flatMap((l) => l.flights ?? []).map((f) => f.flightNumber).join(" + ");

export function flightLinkText(link: FlightLink, f: FlightOption, t: Translate): string {
  if (isTestFlight(f)) return t("Search this route");
  const numbers = flightNumbers(link.legs);
  if (numbers && link.seller) return t("Book {flights} with {airline}", { flights: numbers, airline: link.seller });
  return numbers ? t("Find {flights}", { flights: numbers }) : t(link.legs.length > 1 ? "Find these flights" : "Find this flight");
}

function flightItems(check: BudgetCheckInput, o: PlanOption, line: PlanLine, { t, say }: Words): Item[] {
  const f = o.flight;
  const links = flightLinks(check, f);
  const bags = line.amount - f.price;
  const legs = f.legs.map((l): Item => ({
    label: `${cityName(l.from, t)} → ${cityName(l.to, t)}`,
    note: l.flights?.length
      ? l.flights.map((x) => `${x.flightNumber} ${x.airline}, ${x.from} ${x.departAt.slice(11)} → ${x.to} ${x.arriveAt.slice(11)}${x.arriveAt.slice(0, 10) !== x.departAt.slice(0, 10) ? " (+1)" : ""}`).join(" · ")
      : say(l.summary),
  }));
  // The link sits under the last leg of the ticket it opens.
  for (const link of links) legs[f.legs.indexOf(link.legs[link.legs.length - 1])].link = { text: flightLinkText(link, f, t), url: link.url };
  return bags > 0 ? [...legs, { label: t("Tickets"), amount: f.price }, { label: t("Checked bags"), amount: bags }] : legs;
}

/** The flat we priced, so the traveller picks the same one where a building has several. */
export const unitText = (h: HotelOption, t: Translate) => (h.home?.unit
  ? h.home.sleeps ? t("Priced for: {room}, sleeps {n}", { room: h.home.unit, n: h.home.sleeps }) : t("Priced for: {room}", { room: h.home.unit }) : "");

export const stayLinkText = (h: HotelOption) => (h.home ? (h.address ? "Book this home" : "Find apartments and houses") : h.address ? "Book this hotel" : "Find hotels");

function partItem(check: BudgetCheckInput, o: PlanOption, p: CostPart, { t, money }: Words): Item {
  const place = p.city ? findPlace(p.city) : undefined;
  const city = cityName(p.city ?? "", t);
  const people = peopleIn(check);
  const perDay = () => t(people > 1 ? "{n} days × {people} people, about {amount} each a day" : "{n} days, about {amount} a day", { n: p.days ?? 0, people, amount: money(Math.round(p.amount / Math.max(1, (p.days ?? 1) * people))) });
  const near = () => {
    // A named hotel can be found on the map; an estimate only knows the city.
    const h = o.hotels.find((x) => x.city === place?.city);
    const name = place ? searchName(place) : city;
    return h?.address ? `${h.name}, ${h.address}, ${name}` : `${name} city centre`;
  };
  const airport = (way: "in" | "out") => {
    const leg = way === "in" ? o.flight.legs.find((l) => l.to === airportOf(p.city!)) : o.flight.legs.findLast((l) => l.from === airportOf(p.city!));
    const code = way === "in" ? leg?.flights?.at(-1)?.to : leg?.flights?.[0]?.from;
    return code ? `${code} airport` : `${place ? searchName(place) : city} airport`;
  };
  const how = () => t(p.private ? "Private transfer" : o.transfer.id === "mock-self" ? "Allowance: you choose how to travel" : "Train or bus");
  const home = Boolean(o.hotels[0]?.home);
  switch (p.kind) {
    case "arrival": return { label: t(home ? "Airport to your stay, {city}" : "Airport to hotel, {city}", { city }), note: how(), amount: p.amount, link: { text: t("Route on map"), url: transitLink(airport("in"), near()) } };
    case "departure": return { label: t(home ? "Your stay to airport, {city}" : "Hotel to airport, {city}", { city }), note: how(), amount: p.amount, link: { text: t("Route on map"), url: transitLink(near(), airport("out")) } };
    case "transit": return { label: t("Local transport, {city}", { city }), note: perDay(), amount: p.amount, link: { text: t("Stations nearby"), url: stationsLink(near()) } };
    case "meals": return { label: t("Meals and spending money, {city}", { city }), note: perDay(), amount: p.amount };
    case "insurance": return { label: t("Travel insurance"), note: t(check.ownFlights ? "Allowance: about 5% of stays and travel between cities" : "Allowance: about 5% of flights, stays and travel between cities"), amount: p.amount };
    case "seats": return { label: t("Seat selection"), note: t("{n} flights × {people} travellers", { n: p.flights ?? 0, people }), amount: p.amount };
  }
}

/** The parts of a transport or extras line. Orders from before they were stored get them worked out again. */
function partsOf(check: BudgetCheckInput, o: PlanOption, line: PlanLine): CostPart[] | undefined {
  if (line.parts) return line.parts;
  if (line.category === "transport") return transportParts(check, o.transfer);
  const amount = (c: PlanLine["category"]) => o.lines.find((l) => l.category === c)?.amount ?? 0;
  return extrasFor(check, o.flight, amount("flights") + amount("lodging") + amount("intercity")).parts;
}

/** Undefined when there is nothing to split, staff wrote the line, or the parts don't add up to the amount: the line's own text is shown then. */
export function itemsOf(check: BudgetCheckInput, o: PlanOption, line: PlanLine, w: Words): Item[] | undefined {
  if (line.edited) return undefined;
  const { t, say } = w;
  let items: Item[] | undefined;
  switch (line.category) {
    case "flights": return flightItems(check, o, line, w);
    case "lodging":
      items = o.hotels.map((h) => ({
        label: `${t(h.city)}: ${h.address ? `${h.name} (${say(levelText(h))})` : say(h.name)}`,
        note: `${t(h.nights > 1 ? "{n} nights from {date}" : "{n} night from {date}", { n: h.nights, date: say(h.checkin) })} · ${say(h.proximity)}${h.home?.unit ? ` · ${unitText(h, t)}` : ""}`,
        amount: (h.nightly + h.taxesPerNight) * h.nights * h.rooms,
        link: { text: t(stayLinkText(h)), url: h.bookingUrl },
      }));
      break;
    case "intercity":
      // Worked out here rather than read from the order, so older orders get the right page too.
      items = o.hops.map((h) => ({
        label: say(h.label), note: `${say(h.date)} · ${t("about {n}h", { n: Math.max(1, Math.round(hopMinutes(h) / 60)) })}`, amount: h.price,
        link: { text: t(HOP_LINK_TEXT[h.mode]), url: hopUrl(h, check.adults) },
      }));
      break;
    case "sightseeing":
      items = o.activities.map((a) => ({ label: `${say(a.title)}${o.hotels.length > 1 ? ` (${t(a.city)})` : ""}`, amount: a.price, ...(a.price > 0 ? { link: { text: t("Find tickets"), url: a.bookingUrl } } : {}) }));
      break;
    case "transport":
    case "extras":
      items = partsOf(check, o, line)?.map((p) => partItem(check, o, p, w));
      break;
    default: return undefined;
  }
  const total = items?.reduce((s, i) => s + (i.amount ?? 0), 0);
  return items?.length && Math.abs(total! - line.amount) < 1 ? items : undefined;
}
