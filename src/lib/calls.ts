/**
 * Assisted Booking, delivered by the call centre. Agents phone the customer and
 * talk them through booking on the suppliers' own sites. They see only what a
 * call needs: no email, passport, payment or VAT details, and a customer's name
 * and number only while the booking is theirs. See docs/CALL-CENTRE.md.
 */
import { bookingRefOf, ledger } from "./billing";
import { countryName } from "./countries";
import type { StaffMember } from "./staff";
import { listOrders, mutateOrders } from "./store";
import { tripTitle } from "./trip";
import type { CallTime, Order } from "./types";

export const CALL_TIMES: Record<CallTime, string> = { any: "Any time", morning: "Weekday morning", afternoon: "Weekday afternoon", evening: "Weekday evening", weekend: "Weekend" };
export const OUTCOMES = { no_answer: "No answer", call_again: "Agreed to call again", done: "Finished" } as const;
export type Outcome = keyof typeof OUTCOMES;

const KEEP_DAYS = 180; // phone number and call notes, after the booking is finished

const isAssisted = (o: Order) => o.tier === "assisted" && ledger([o]).length > 0 && o.status !== "refunded" && !o.cancellation;
/** Paid for, Blueprint ready, and not finished yet. */
export const needsCall = (o: Order) => isAssisted(o) && o.status === "published" && !o.call?.doneAt;
export const waitingSince = (o: Order) => o.publishedAt ?? ledger([o]).at(-1)?.paidAt ?? o.createdAt;

/** What the list shows. No name or number, because the booking isn't theirs yet. */
export interface CallRow { ref: string; trip: string; departs: string; country: string; when: string; since: string; agent?: string; mine: boolean; tries: number; done: boolean; test: boolean }

export async function callLists(who: StaffMember): Promise<{ waiting: CallRow[]; taken: CallRow[]; finished: CallRow[]; notReady: number }> {
  const all = (await listOrders()).filter(isAssisted);
  const row = (o: Order): CallRow => ({
    ref: bookingRefOf(o), trip: tripTitle(o.check), departs: o.check.departDate, country: countryName(o.details?.country), when: CALL_TIMES[o.details?.callTime ?? "any"],
    since: waitingSince(o), agent: o.call?.agentName, mine: o.call?.agentId === who.id, tries: o.call?.log.length ?? 0, done: Boolean(o.call?.doneAt), test: ledger([o])[0].mode !== "live",
  });
  const open = all.filter(needsCall).sort((a, b) => waitingSince(a).localeCompare(waitingSince(b)));
  const seesAll = who.role === "owner";
  return {
    waiting: open.filter((o) => !o.call?.agentId).map(row),
    taken: open.filter((o) => o.call?.agentId && (seesAll || o.call.agentId === who.id)).map(row),
    finished: all.filter((o) => o.call?.doneAt && (seesAll || o.call.agentId === who.id)).sort((a, b) => b.call!.doneAt!.localeCompare(a.call!.doneAt!)).slice(0, 50).map(row),
    notReady: all.filter((o) => o.status !== "published" && !o.call?.doneAt).length,
  };
}

/** The booking, if this person is working on it now. The owner can open any open one. */
export async function openCall(ref: string, who: StaffMember): Promise<Order | null> {
  const o = (await listOrders()).find((x) => bookingRefOf(x) === ref);
  return o && needsCall(o) && (who.role === "owner" || o.call?.agentId === who.id) ? o : null;
}

function change<R>(ref: string, fn: (o: Order) => R): Promise<R> {
  return mutateOrders((all) => {
    const o = Object.values(all).find((x) => bookingRefOf(x) === ref);
    if (!o || !needsCall(o)) throw new Error("This booking is no longer waiting for a call.");
    return fn(o);
  });
}

/** Two agents clicking together: the first one gets it. */
export const takeCall = (ref: string, who: StaffMember) => change(ref, (o) => {
  if (o.call?.agentId && o.call.agentId !== who.id) throw new Error("Someone else has just taken this booking.");
  o.call = { log: [], ...o.call, agentId: who.id, agentName: who.name };
  return o.id;
});

const mustBeTheirs = (o: Order, who: StaffMember) => {
  if (who.role !== "owner" && o.call?.agentId !== who.id) throw new Error("This booking isn't yours.");
};

export const giveBack = (ref: string, who: StaffMember) => change(ref, (o) => {
  mustBeTheirs(o, who);
  delete o.call?.agentId;
  delete o.call?.agentName;
  return o.id;
});

/** Twelve or more digits in a row, however they are spaced, is probably a card number. */
export const looksLikeCard = (s: string) => /(?:\d[ .\-/]*){12,}/.test(s);

export const logCall = (ref: string, who: StaffMember, outcome: Outcome, note: string) => {
  if (looksLikeCard(note)) throw new Error("That looks like a card number. Never write down or ask for card details.");
  return change(ref, (o) => {
    mustBeTheirs(o, who);
    const call = (o.call ??= { log: [] });
    const at = new Date().toISOString();
    call.log.push({ at, by: who.name, outcome, note });
    if (outcome === "done") call.doneAt = at;
    return o.id;
  });
};

/** Removes phone numbers and call notes some time after the work is finished. */
export function tidyCalls(all: Record<string, Order>, now = new Date()): void {
  for (const o of Object.values(all)) {
    if (!o.call?.doneAt || now.getTime() - Date.parse(o.call.doneAt) <= KEEP_DAYS * 864e5) continue;
    if (o.details) delete o.details.phone;
    for (const l of o.call.log) l.note = "";
  }
}
