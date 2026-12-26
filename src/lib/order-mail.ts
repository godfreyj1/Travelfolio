/** The emails about one order. Each is sent once; one that fails is tried again by the nightly job. */
import { cancelledMail, choiceMail, confirmationMail, copyMail, reminderMail } from "@/content/emails";
import { translator } from "@/i18n";
import { audit } from "./audit";
import { bookingRefOf, isUnpaid, paymentsOf } from "./billing";
import { fmtExact } from "./currency";
import { noticeTime } from "./dates";
import { releaseAt } from "./deliver";
import { asLang } from "./i18n";
import { serial } from "./jsonfile";
import { mailProblem, plainText, sendMail, type Mail } from "./mail";
import { addressCode } from "./no-reminders";
import { tierName } from "./payments";
import { getOrder, listOrders, updateOrder } from "./store";
import { tripTitle } from "./trip";
import type { Order } from "./types";

const RETRY_DAYS = 5; // a confirmation is due within five days of the purchase

const path = (o: Order) => `/order/${o.id}`;
const nameOf = (o: Order) => plainText(o.details?.name ?? "");

export const needsConfirmation = (o: Order) => Boolean(o.agreement && !o.confirmationSentAt && o.details?.email && paymentsOf(o).length);
export const needsCancelNotice = (o: Order) => Boolean(o.cancellation && !o.cancellation.acknowledgedAt && o.details?.email);
export const needsChoiceMail = (o: Order) => Boolean(o.status === "needs_choice" && o.tradeoff && !o.tradeoff.emailedAt && !o.cancellation && o.details?.email);
export const needsCopy = (o: Order) => Boolean(o.emailRequestedAt && !o.emailSentAt && o.details?.email && o.status === "published");

/** Sends one email if it is still needed. One at a time per order, so two triggers can't send it twice. */
function once(id: string, what: string, needed: (o: Order) => boolean, make: (o: Order) => Mail, done: (o: Order, at: string) => Partial<Order>, to = (o: Order) => o.details!.email): Promise<boolean> {
  return serial(`mail-${id}`, async () => {
    const o = await getOrder(id);
    if (mailProblem() || !o || !needed(o)) return false;
    try {
      await sendMail(to(o), make(o), asLang(o.lang));
    } catch (e) {
      console.error("[mail]", what, id, (e as Error).message.replace(/\S+@\S+/g, "(email)"));
      return false;
    }
    await updateOrder(id, (now) => done(now, new Date().toISOString()));
    await audit("system", `Emailed the customer: ${what}`, id);
    return true;
  });
}

export const sendConfirmation = (id: string) => once(id, "purchase confirmation", needsConfirmation, (o) => {
  const lang = asLang(o.lang);
  const p = paymentsOf(o)[0];
  return confirmationMail(lang, {
    name: nameOf(o), tier: p.tier, trip: tripTitle(o.check, translator(lang)), price: fmtExact(p.amount, p.currency, lang),
    bookingRef: bookingRefOf(o), orderedAt: noticeTime(p.paidAt, lang), orderPath: path(o), startNow: o.agreement!.startNow,
  });
}, (o, at) => ({ confirmationSentAt: at, ...releaseAt(o, at) })); // in one step, so delivery is never before the confirmation

/** The customer mistyped their address, so the confirmation can't go out. Only while the plan is held for it. */
export async function correctEmail(id: string, email: string): Promise<boolean> {
  await serial(`mail-${id}`, () => updateOrder(id, (o) => (needsConfirmation(o) && o.status === "drafted" && !o.cancellation ? { details: { ...o.details!, email } } : {})));
  return sendConfirmation(id);
}

export const sendChoice = (id: string) => once(id, "a choice is waiting", needsChoiceMail, (o) => {
  const lang = asLang(o.lang);
  return choiceMail(lang, { name: nameOf(o), trip: tripTitle(o.check, translator(lang)), bookingRef: bookingRefOf(o), orderPath: path(o) });
}, (o, at) => (o.tradeoff ? { tradeoff: { ...o.tradeoff, emailedAt: at } } : {}));

export const sendCopy = (id: string) => once(id, "link to the Blueprint", needsCopy, (o) => {
  const lang = asLang(o.lang);
  return copyMail(lang, { name: nameOf(o), trip: tripTitle(o.check, translator(lang)), bookingRef: bookingRefOf(o), orderPath: path(o) });
}, (_, at) => ({ emailSentAt: at }));

export const sendCancelNotice = (id: string) => once(id, "cancellation received", needsCancelNotice, (o) => {
  const lang = asLang(o.lang);
  const p = paymentsOf(o).at(-1)!;
  const c = o.cancellation!;
  return cancelledMail(lang, {
    name: plainText(c.name), bookingRef: bookingRefOf(o), product: translator(lang)(tierName(p.tier)), orderedAt: noticeTime(p.paidAt, lang),
    cancelledAt: noticeTime(c.at, lang), refund: fmtExact(c.amount, c.currency, lang), declined: o.tradeoff?.answer === "declined",
  });
}, (o, at) => (o.cancellation ? { cancellation: { ...o.cancellation, acknowledgedAt: at } } : {}));

/** The one reminder about a trip that isn't paid for. Whether it is due is decided in unpaid.ts. */
export const sendReminder = (id: string, keptUntil: string) => once(id, "reminder about an unpaid trip", (o) => Boolean(o.reminder && !o.reminder.sentAt && isUnpaid(o)), (o) => {
  const lang = asLang(o.lang);
  return reminderMail(lang, { trip: tripTitle(o.check, translator(lang)), orderPath: path(o), keptUntil: noticeTime(keptUntil, lang), stopPath: `/stop-reminders?k=${addressCode(o.reminder!.email)}` });
}, (o, at) => (o.reminder ? { reminder: { ...o.reminder, sentAt: at } } : {}), (o) => o.reminder!.email);

/** Paid and ready, but the confirmation email hasn't gone out. */
export const isHeld = (o: Order) => o.status === "drafted" && !o.cancellation;

/** In the first hour the customer is probably waiting at the screen, so try more often than the other emails. */
export async function retryConfirmations(now = Date.now()): Promise<void> {
  if (mailProblem()) return;
  for (const o of await listOrders()) if (needsConfirmation(o) && !o.cancellation && now - Date.parse(paymentsOf(o)[0].paidAt) < 36e5) await sendConfirmation(o.id);
}

/** Tries again what couldn't be sent. */
export async function sendMissedMail(now = Date.now()): Promise<void> {
  if (mailProblem()) return;
  const recent = (iso?: string) => Boolean(iso && now - Date.parse(iso) < RETRY_DAYS * 864e5);
  for (const o of await listOrders()) {
    if (needsConfirmation(o) && (isHeld(o) || recent(paymentsOf(o)[0].paidAt))) await sendConfirmation(o.id);
    if (needsChoiceMail(o)) await sendChoice(o.id);
    if (needsCancelNotice(o)) await sendCancelNotice(o.id);
    if (needsCopy(o) && recent(o.emailRequestedAt)) await sendCopy(o.id);
  }
}
