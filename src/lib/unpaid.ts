/**
 * Trips nobody paid for: one reminder after 24 hours, for people who asked for it, and deletion after 72 hours.
 * A trip is only deleted once the payment company says that none of its checkouts can still bring in money.
 */
import { audit } from "./audit";
import { attemptsOf, confirmPayment, isUnpaid } from "./billing";
import { mailProblem } from "./mail";
import { addressCode, stoppedReminders } from "./no-reminders";
import { sendReminder } from "./order-mail";
import { checkoutState, type CheckoutState } from "./payments";
import { draftSafely } from "./pipeline";
import { listOrders, mutateOrders } from "./store";
import { countRemoved } from "./traffic";
import type { Order } from "./types";
import { dateOutOfRange } from "./validate";

const HOUR = 36e5;
export const REMIND_HOURS = 24;
export const KEEP_HOURS = 72;
/** Leaves time to finish a checkout that was opened in the last second. */
const GRACE = 10 * 60_000;
/** One person's trips, or an address typed in by someone else, bring at most this many reminders in 72 hours. */
const PER_ADDRESS = 3;
/** The mailbox allows 500 emails an hour, and purchase confirmations matter more. */
const PER_RUN = 100;

const age = (o: Order, now: number) => now - Date.parse(o.createdAt);
export const keptUntil = (o: Order) => new Date(Date.parse(o.createdAt) + KEEP_HOURS * HOUR).toISOString();
export const isExpired = (o: Order, now = Date.now()) => isUnpaid(o) && age(o, now) >= KEEP_HOURS * HOUR;
/** The time for the reminder has come, so asking for one makes no sense any more. */
export const isReminderTime = (o: Order, now = Date.now()) => age(o, now) >= REMIND_HOURS * HOUR;
export const canAskReminder = (o: Order, now = Date.now()) => isUnpaid(o) && !isReminderTime(o, now) && !mailProblem();

async function states(o: Order): Promise<CheckoutState[]> {
  return Promise.all(attemptsOf(o).map(checkoutState));
}

/** Records a payment whose notice never reached us. */
async function recover(o: Order): Promise<void> {
  for (const a of attemptsOf(o)) {
    if ((await checkoutState(a)) !== "money") continue;
    const { first } = await confirmPayment(o.id, a.ref);
    if (first) await draftSafely(o.id);
  }
}

export async function deleteExpired(now = Date.now()): Promise<number> {
  const removed: Order[] = [];
  for (const o of await listOrders()) {
    if (!isExpired(o, now - GRACE)) continue;
    try {
      const all = await states(o);
      if (all.includes("money")) await recover(o);
      if (all.some((s) => s !== "closed")) continue;
    } catch (e) { // we don't know, so we keep it and ask again in an hour
      console.error("[unpaid trip kept]", o.id, (e as Error).message);
      continue;
    }
    const gone = await mutateOrders((orders) => {
      const current = orders[o.id];
      // Someone may have started to pay while we were asking.
      if (!current || !isUnpaid(current) || attemptsOf(current).length !== attemptsOf(o).length) return false;
      return delete orders[o.id];
    });
    if (gone) removed.push(o);
  }
  if (removed.length) {
    await countRemoved(removed);
    await audit("system", `Deleted ${removed.length} unpaid ${removed.length > 1 ? "trips" : "trip"} older than ${KEEP_HOURS} hours`);
  }
  return removed.length;
}

export async function sendReminders(now = Date.now()): Promise<number> {
  if (mailProblem()) return 0;
  const orders = await listOrders();
  const stopped = await stoppedReminders();
  const had: Record<string, number> = {};
  for (const o of orders) if (o.reminder?.sentAt) had[addressCode(o.reminder.email)] = (had[addressCode(o.reminder.email)] ?? 0) + 1;
  let sent = 0;
  for (const o of orders) {
    if (sent >= PER_RUN) break;
    if (!o.reminder || o.reminder.sentAt || !isUnpaid(o) || !isReminderTime(o, now) || isExpired(o, now) || dateOutOfRange(o.check.departDate)) continue;
    const who = addressCode(o.reminder.email);
    if (Object.hasOwn(stopped, who) || (had[who] ?? 0) >= PER_ADDRESS) continue;
    try {
      if ((await states(o)).includes("money")) continue; // they paid, or a payment is on its way
    } catch (e) {
      console.error("[reminder waits]", o.id, (e as Error).message);
      continue;
    }
    if (!(await sendReminder(o.id, keptUntil(o)))) continue;
    had[who] = (had[who] ?? 0) + 1;
    sent++;
  }
  return sent;
}
