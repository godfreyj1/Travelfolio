/**
 * Traveller value-adds: season and cheaper-date tips (shown free in the
 * preview) plus money, watch-out and disruption notes (full Blueprint).
 * All figures are estimates and say so.
 */
import { inEu } from "./countries";
import { fmt } from "./currency";
import { tripHub } from "./hubs";
import { countryInfo, lowMonths, seasonOf } from "./places";
import { AUTO_NORM } from "./providers/cars";
import { addDays } from "./trip";
import { findPlace } from "./world";
import { wantsHome } from "./stay";
import type { BlueprintDetails, BudgetCheckInput, Insight, PlanOption } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Typical relative fare by departure weekday (Sun..Sat). A common pattern, not a guarantee. */
const WEEKDAY_FACTOR = [1.07, 1.0, 0.93, 0.94, 1.0, 1.08, 1.02];
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Where EU261 applies: the EU, Iceland, Norway and Switzerland. */
const eu261 = (country = "") => inEu(country) || ["IS", "NO", "CH"].includes(country);
const DRIVES_LEFT = "GB IE MT CY IM JE GG JP TH MY SG ID BN TL HK MO IN LK NP BT BD PK MV ZA BW NA ZW ZM MZ MW LS SZ KE TZ UG MU SC AU NZ FJ PG SB TO WS KI TV NR CK NU JM BB BS TT GY SR AG LC VC GD DM KN AI BM KY MS TC VG VI FK SH".split(" ");

const dayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const countriesOf = (check: BudgetCheckInput) => [...new Set(check.stops.map((s) => findPlace(s.code)?.country).filter(Boolean) as string[])];

/** Free tips: when to go and which nearby date is likely cheaper. */
export function freeInsights(check: BudgetCheckInput, flightCost: number): Insight[] {
  const out: Insight[] = [];
  const connect = !check.ownFlights && check.routing === "flexible" ? tripHub(check) : undefined;
  if (connect) {
    out.push({ kind: "watch", title: `Connect through ${connect.hub.city}`,
      text: `We expect no direct flight from ${connect.home.city} to ${connect.far.city}, so the price allows for a flight through a larger airport such as ${connect.hub.city}. Book the whole journey on one ticket: if the first flight is late, the airline should then get you onto a later one.` });
  }
  for (const country of countriesOf(check)) {
    const season = seasonOf(country, check.departDate);
    const name = countryInfo(country)?.name ?? country;
    const low = lowMonths(country).map((m) => MONTHS[m - 1]).join(", ");
    if (season === "peak") {
      out.push({ kind: "season", title: `Peak season in ${name}`,
        text: check.ownFlights ? `Your dates fall in ${name}'s busiest months, so places to stay cost more (our estimates add about 25%).` : `Your dates fall in ${name}'s busiest months, so ${wantsHome(check) ? "places to stay" : "hotels"} and flights cost more (our estimates add about 25% to ${wantsHome(check) ? "stays" : "hotels"} and 15% to flights).${low ? ` Best-value months are usually ${low}.` : ""}` });
    } else if (season === "low") {
      out.push({ kind: "season", title: `Good-value season in ${name}`,
        text: `Your dates fall in a quieter, cheaper time for ${name}. Check opening hours and weather for this time of year.` });
    }
  }
  if (check.flexDays > 0 && !check.ownFlights) {
    const base = WEEKDAY_FACTOR[dayOf(check.departDate)];
    let bestDate = check.departDate;
    let bestF = base;
    for (let d = -check.flexDays; d <= check.flexDays; d++) {
      const date = addDays(check.departDate, d);
      const f = WEEKDAY_FACTOR[dayOf(date)];
      if (f < bestF - 0.001) { bestF = f; bestDate = date; }
    }
    if (bestDate !== check.departDate) {
      const saving = Math.round(flightCost * (1 - bestF / base));
      out.push({ kind: "dates", title: `Leaving on a ${WEEKDAY[dayOf(bestDate)]} could be cheaper`,
        text: `Within your ±${check.flexDays}-day flexibility, leaving on ${WEEKDAY[dayOf(bestDate)]} ${bestDate} is often cheaper than ${WEEKDAY[dayOf(check.departDate)]} ${check.departDate}. Estimated saving around ${fmt(saving, check.currency)} on flights, based on typical weekday patterns rather than live fares.` });
    }
  }
  return out;
}

export const STEP_FREE = "Confirm step-free access";

/** Wishes from checkout that our suppliers' prices can't promise, so the traveller must look themselves. */
export function wishNotes(d: Pick<BlueprintDetails, "fareFlex" | "ground">, home = false): Insight[] {
  const out: Insight[] = [];
  if (d.fareFlex === "changeable") out.push({ kind: "watch", title: "Pick a fare you can change",
    text: "You asked for tickets that can be changed. The flight price in this plan is for the lowest fare, which may not allow changes. On the booking page, choose a fare that allows them and check what it adds before you pay." });
  if (d.ground.includes("step_free")) out.push({ kind: "watch", title: STEP_FREE,
    text: `You asked for step-free access. We can't check lifts and entrances automatically. Before you pay, ask the ${home ? "host about steps, lifts and door widths" : "hotel for an accessible room"}, and ask the airline for assistance at least 48 hours before you fly.` });
  return out;
}

/** Full Blueprint notes: money, watch-outs and what to do if things go wrong. */
export function fullInsights(check: BudgetCheckInput, plan?: PlanOption): Insight[] {
  const out: Insight[] = [];
  for (const country of countriesOf(check)) {
    const c = countryInfo(country);
    if (!c) continue;
    out.push({ kind: "money", title: `Money and plugs in ${c.name}`,
      text: `Currency: ${c.currency}. Plugs: ${c.plugs}. Tipping: ${c.tipping}.${c.note ? ` ${c.note}` : ""} Use a card without foreign transaction fees and always pay in the local currency when a card machine offers a conversion.` });
  }
  if (check.carHire) {
    const country = findPlace(check.carHire.pickupCity)?.country ?? "";
    const left = DRIVES_LEFT.includes(country);
    out.push({ kind: "watch", title: "Before you collect the hire car",
      text: `${left ? "Traffic drives on the left here. " : ""}Bring your licence and check whether you need an International Driving Permit. The main driver needs a credit card (not debit) in their own name for the deposit, which can be large. Photograph the car at pick-up and return it with the agreed fuel level.${check.carHire.transmission === "automatic" && !AUTO_NORM.includes(country) ? " Automatics are scarcer here, so book early." : ""}${check.carHire.pickupCity !== check.carHire.dropoffCity ? " Confirm the one-way fee before you pay." : ""}` });
  }
  const home = wantsHome(check);
  if (home) {
    out.push({ kind: "watch", title: "Before you book an apartment or house",
      text: "Check that it sleeps your whole group and has the bedrooms you need. Look at the total price with the cleaning fee, the deposit, the minimum number of nights and the cancellation rules. Ask how you collect the keys, especially if you land late." });
  }
  out.push({ kind: "watch", title: "Costs that catch travellers out",
    text: `Checked-bag and seat fees, resort or city taxes paid at the ${home ? "property" : "hotel"}, card conversion fees, airport transport at night when trains stop, and visa or travel-authorisation fees. Your Blueprint already counts ${check.ownFlights ? "" : "bags and "}${home ? "tourist" : "hotel"} taxes; check the rest before you book.` });
  if (check.extras && !check.extras.insurance) {
    out.push({ kind: "watch", title: "Travel insurance isn't in your budget",
      text: "You chose not to include insurance. We strongly recommend cover for medical costs, cancellation and missed connections; it usually costs a few percent of the trip." });
  }
  if (plan?.flight.id.includes("+") || check.flightPattern === "multi_city") {
    out.push({ kind: "disruption", title: "Separate tickets need longer gaps",
      text: "If your flights are on separate tickets, an airline won't rebook you when an earlier flight is late. Leave at least 3 hours (or a night) between them, and buy insurance that covers missed connections." });
  }
  if (eu261(findPlace(check.origin)?.country) || check.stops.some((s) => eu261(findPlace(s.code)?.country))) {
    out.push({ kind: "disruption", title: "Know your rights if a flight is delayed or cancelled",
      text: "Flights departing the EU (and EU airlines flying into it) fall under EU261: you can be owed care, rebooking and, for long delays, compensation. Keep receipts and ask the airline in writing." });
  }
  out.push({ kind: "disruption", title: "If something goes wrong",
    text: `Save your booking references offline, keep the ${home ? "host" : "hotel"}'s phone number handy, and for strikes or weather check the airline app first: rebooking yourself there is usually faster than the queue.` });
  if (check.stops.length > 1 && check.flightPattern === "return") {
    out.push({ kind: "watch", title: "You fly home from your first city",
      text: "Because your flights are a return, you'll travel back to the first city on your last day. Allow plenty of time, or choose an open-jaw ticket (home from your last city) to save the journey." });
  }
  return out;
}
