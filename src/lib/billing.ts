/**
 * Money records on orders: confirmed payments, proofs of payment and refunds.
 * Every change runs inside mutateOrders, so two requests arriving together
 * (the return page and the processor's notification, or two refund clicks)
 * can't record a payment twice or refund more than was paid.
 */
import { randomBytes, randomInt } from "crypto";
import { audit } from "./audit";
import { tidyCalls } from "./calls";
import { fetchRefund, modeOf, ProcessorError, sendRefund, toCents, verifyAttempt, type Confirmed } from "./payments";
import { getSettings, sellerNow } from "./settings";
import type { StaffMember } from "./staff";
import { getOrder, listOrders, mutateOrders } from "./store";
import { decideVat, tidyPlaces } from "./vat";
import type { Currency, Order, Payment, PaymentAttempt, PaymentMode, Processor, Refund, RefundStatus } from "./types";

const UNPAID = ["preview", "awaiting_payment"];
/** No money ever came in. Refunded and cancelled orders were paid, so they never count. */
export const isUnpaid = (o: Order) => UNPAID.includes(o.status) && !o.payments?.length && !o.refunds?.length && !o.cancellation;
const round = (n: number) => Math.round(n * 100) / 100;

function processorOfRef(ref: string): Processor {
  return ref.startsWith("tf_") ? "paystack" : ref.startsWith("cs_") ? "stripe" : "mock";
}

/** Checkouts started. Orders made before this module kept only the latest reference. */
export function attemptsOf(o: Order): PaymentAttempt[] {
  if (o.attempts) return o.attempts;
  if (!o.fee || !o.paymentRef) return [];
  const processor = processorOfRef(o.paymentRef);
  return [{ ...o.fee, ref: o.paymentRef, processor, mode: modeOf(processor), tier: o.tier, startedAt: o.createdAt }];
}

/** Confirmed payments, including those from orders made before this module. */
export function paymentsOf(o: Order): Payment[] {
  if (o.payments) return o.payments;
  if (UNPAID.includes(o.status)) return [];
  return attemptsOf(o).map(({ startedAt, ...a }) => ({ ...a, paidAt: startedAt, receiptNo: `OLD-${o.id}`, customerName: o.details?.name ?? "" }));
}

/** Money already returned or on its way back. A failed refund gives the amount back. */
export function refundedOn(o: Order, paymentRef?: string): number {
  return round((o.refunds ?? []).filter((r) => r.status !== "failed" && (!paymentRef || r.paymentRef === paymentRef)).reduce((s, r) => s + r.amount, 0));
}
export const refundable = (o: Order, p: Payment) => round(p.amount - refundedOn(o, p.ref));

/** Keeps the order's status in step with its refunds. */
function syncStatus(o: Order) {
  const paid = paymentsOf(o).reduce((s, p) => s + p.amount, 0);
  const back = (o.refunds ?? []).filter((r) => r.status === "pending" || r.status === "processed").reduce((s, r) => s + r.amount, 0);
  const full = paid > 0 && toCents(back) >= toCents(paid);
  if (full && o.status !== "refunded") {
    o.statusBeforeRefund = o.status;
    o.status = "refunded";
  } else if (!full && o.status === "refunded" && o.statusBeforeRefund) {
    o.status = o.statusBeforeRefund;
    delete o.statusBeforeRefund;
  }
}

/** Next number in the year's sequence. Test and demo payments have their own, so real ones have no gaps. */
function nextReceipt(all: Record<string, Order>, mode: PaymentMode, year: string): string {
  const prefix = `${mode === "live" ? "TF" : mode.toUpperCase()}-${year}-`;
  let max = 0;
  for (const o of Object.values(all)) for (const p of o.payments ?? []) if (p.receiptNo.startsWith(prefix)) max = Math.max(max, Number(p.receiptNo.slice(prefix.length)));
  return prefix + String(max + 1).padStart(5, "0");
}

const REF_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // nothing that looks alike

/** Short reference customers quote, e.g. TRV-7K4M9Q. The order id isn't used because it opens the Blueprint page. */
function newBookingRef(all: Record<string, Order>): string {
  const used = new Set(Object.values(all).map((o) => o.bookingRef));
  for (;;) {
    const ref = `TRV-${Array.from({ length: 6 }, () => REF_LETTERS[randomInt(REF_LETTERS.length)]).join("")}`;
    if (!used.has(ref)) return ref;
  }
}
export const bookingRefOf = (o: Order) => o.bookingRef ?? o.id;

/**
 * Checks a checkout with the processor and records it. Safe to call repeatedly.
 * `first` is true only for the call that turned the order from unpaid to paid.
 */
export async function confirmPayment(orderId: string, ref: string): Promise<{ paid: boolean; first: boolean }> {
  const order = await getOrder(orderId);
  const attempt = order && attemptsOf(order).find((a) => a.ref === ref);
  if (!order || !attempt) return { paid: false, first: false };
  if (paymentsOf(order).some((p) => p.ref === ref)) return { paid: true, first: false };
  const ok = await verifyAttempt(orderId, attempt);
  return ok ? recordPayment(orderId, attempt, ok) : { paid: false, first: false };
}

export async function recordPayment(orderId: string, a: PaymentAttempt, c: Confirmed): Promise<{ paid: boolean; first: boolean }> {
  const settings = await getSettings();
  const place = a.place && { ...a.place, ...c.place };
  const result = await mutateOrders((all) => {
    const o = all[orderId];
    if (!o) return { paid: false, first: false };
    const before = paymentsOf(o);
    if (before.some((p) => p.ref === a.ref)) return { paid: true, first: false };
    const paidAt = c.paidAt ?? new Date().toISOString();
    const receiptNo = nextReceipt(all, a.mode, new Date().toISOString().slice(0, 4));
    o.payments = [...before, {
      ref: a.ref, processor: a.processor, mode: a.mode, tier: a.tier, amount: a.amount, currency: a.currency,
      paidAt, receiptNo, customerName: o.details?.name ?? "", seller: sellerNow(settings), processorFee: c.processorFee, processorId: c.processorId, recordedAt: new Date().toISOString(),
      place, vat: decideVat(place, a.tier, settings.vat),
    }];
    for (const x of o.attempts ?? []) if (x.ref === a.ref) delete x.place; // now on the payment
    tidyPlaces(all, settings.vat.keepYears);
    tidyCalls(all);
    o.bookingRef ??= newBookingRef(all);
    const first = UNPAID.includes(o.status);
    if (first) {
      // The customer may have opened several checkouts: keep what they actually paid for.
      Object.assign(o, { status: "paid", tier: a.tier, fee: { amount: a.amount, currency: a.currency }, paymentRef: a.ref, agreement: a.agreement ?? o.agreement, demoPayment: a.mode === "demo" });
      delete o.reminder; // no longer needed
    }
    return { paid: true, first, receiptNo };
  });
  if ("receiptNo" in result) await audit("system", `Payment received, proof of payment ${result.receiptNo}${result.first ? "" : " (second payment on this order)"}`, orderId);
  return { paid: result.paid, first: result.first };
}

export async function findByPaymentRef(ref: string): Promise<Order | null> {
  return (await listOrders()).find((o) => attemptsOf(o).some((a) => a.ref === ref)) ?? null;
}

export async function refundPayment(orderId: string, paymentRef: string, amount: number, reason: string, who: StaffMember, manual: boolean): Promise<Refund> {
  const id = `tfr-${randomBytes(9).toString("hex")}`;
  // Reserve the amount first, so a second click can't send it twice.
  const { refund, payment } = await mutateOrders((all) => {
    const o = all[orderId];
    const p = o && paymentsOf(o).find((x) => x.ref === paymentRef);
    if (!p) throw new Error("That payment doesn't exist.");
    if (!(amount > 0) || toCents(amount) !== round(amount * 100)) throw new Error("Enter an amount with at most two decimals.");
    if (toCents(amount) > toCents(refundable(o, p))) throw new Error(`Only ${refundable(o, p)} ${p.currency} is left to refund on this payment.`);
    if (!manual && p.mode !== "demo" && modeOf(p.processor) !== p.mode) throw new Error(`This was a ${p.mode} payment, but the site now uses ${modeOf(p.processor)} keys. Refund it in the ${p.processor} dashboard, then record it here.`);
    const r: Refund = {
      id, paymentRef, amount: round(amount), currency: p.currency, reason, settledAt: manual ? new Date().toISOString() : undefined, via: manual ? "manual" : "processor",
      status: manual ? "processed" : "requested", by: who.name, at: new Date().toISOString(),
    };
    o.payments = paymentsOf(o);
    o.refunds = [...(o.refunds ?? []), r];
    syncStatus(o);
    return { refund: r, payment: p };
  });
  let result = refund;
  if (!manual) {
    try {
      result = (await setRefund(orderId, id, await sendRefund(orderId, payment, refund))) ?? refund;
    } catch (e) {
      const message = (e as Error).message;
      // A clear "no" frees the amount. A timeout doesn't: the refund may have gone through.
      result = (await setRefund(orderId, id, { status: e instanceof ProcessorError ? "failed" : "check", error: message })) ?? refund;
    }
  }
  await audit(who, `${manual ? "Recorded a refund made elsewhere" : "Refund"} of ${result.amount} ${result.currency}: ${result.status}. Reason: ${reason}`, orderId);
  return result;
}

const isFinal = (s: RefundStatus) => s === "processed" || s === "failed";

export function setRefund(orderId: string, refundId: string, patch: Partial<Pick<Refund, "status" | "processorRef" | "error">>): Promise<Refund | null> {
  return mutateOrders((all) => {
    const o = all[orderId];
    const r = o?.refunds?.find((x) => x.id === refundId);
    if (!o || !r) return null;
    // A late or repeated "pending" never undoes a final answer.
    const status = patch.status && !(isFinal(r.status) && !isFinal(patch.status)) ? patch.status : r.status;
    Object.assign(r, patch, { status });
    if (status === "processed") r.settledAt ??= new Date().toISOString();
    if (status === "processed") delete r.error;
    syncStatus(o);
    return { ...r };
  });
}

export async function refreshRefund(orderId: string, refundId: string): Promise<Refund | null> {
  const o = await getOrder(orderId);
  const r = o?.refunds?.find((x) => x.id === refundId);
  const p = o && r && paymentsOf(o).find((x) => x.ref === r.paymentRef);
  if (!r || !p) return null;
  if (!r.processorRef) throw new Error("We have no processor reference for this refund. Look it up in the processor's dashboard, then mark it below.");
  return setRefund(orderId, refundId, { status: await fetchRefund(p.processor, r.processorRef) });
}

/** A refund notification from the processor, including refunds started in its own dashboard. */
export async function applyRefundNotice(orderId: string, n: { paymentRef: string; refundIds: string[]; amount: number; status: RefundStatus; processorRef?: string }) {
  const change = await mutateOrders((all) => {
    const o = all[orderId];
    const p = o && paymentsOf(o).find((x) => x.ref === n.paymentRef);
    if (!p) return null;
    const mine = (o.refunds ?? []).filter((r) => r.paymentRef === n.paymentRef);
    const known = mine.find((r) => n.refundIds.includes(r.id) || (r.processorRef && n.refundIds.includes(r.processorRef)))
      ?? mine.find((r) => !isFinal(r.status) && toCents(r.amount) === toCents(n.amount));
    if (known) {
      if (known.status === n.status || (isFinal(known.status) && !isFinal(n.status))) return null;
      known.status = n.status;
      if (n.status === "processed") known.settledAt ??= new Date().toISOString();
      syncStatus(o);
      return `Processor says the refund of ${known.amount} ${known.currency} is: ${n.status}`;
    }
    // Processors repeat notices. One that matches a finished refund we can't tell apart by id is treated as a repeat.
    const repeat = mine.some((r) => r.status === "processed" && toCents(r.amount) === toCents(n.amount) && (r.via !== "dashboard" || !n.processorRef));
    if (n.status !== "processed" || repeat) return null;
    const amount = Math.min(round(n.amount), refundable(o, p));
    if (amount <= 0) return null;
    o.payments = paymentsOf(o);
    o.refunds = [...(o.refunds ?? []), {
      id: n.processorRef ?? n.refundIds[0] ?? `tfr-${randomBytes(9).toString("hex")}`, paymentRef: n.paymentRef, amount, currency: p.currency,
      reason: `Started in the ${p.processor} dashboard`, via: "dashboard", status: "processed", by: "System", at: new Date().toISOString(), settledAt: new Date().toISOString(), processorRef: n.processorRef,
    }];
    syncStatus(o);
    return `Refund of ${amount} ${p.currency} started in the ${p.processor} dashboard was recorded`;
  });
  if (change) await audit("system", change, orderId);
}

export interface LedgerRow extends Payment {
  orderId: string;
  bookingRef: string;
  email: string;
  refunded: number;
  net: number;
  duplicate: boolean;
}

/** Every payment, newest first. Net is after refunds and, where the processor reports them, its fees. */
export function ledger(orders: Order[]): LedgerRow[] {
  return orders.flatMap((o) => {
    const ps = paymentsOf(o);
    const kept = ps.filter((p) => refundable(o, p) > 0).length;
    return ps.map((p, i) => {
      const refunded = refundedOn(o, p.ref);
      return { ...p, orderId: o.id, bookingRef: bookingRefOf(o), email: o.details?.email ?? "", refunded, net: round(p.amount - refunded - (p.processorFee ?? 0)), duplicate: i > 0 && kept > 1 && refundable(o, p) > 0 };
    });
  }).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
}

/** VAT already inside a price. */
export const vatInside = (amount: number, rate: number) => round(amount - amount / (1 + rate / 100));

export const totals = (rows: LedgerRow[], currency: Currency) => {
  const mine = rows.filter((r) => r.currency === currency);
  const sum = (f: (r: LedgerRow) => number) => round(mine.reduce((s, r) => s + f(r), 0));
  return { count: mine.length, gross: sum((r) => r.amount), refunded: sum((r) => r.refunded), fees: sum((r) => r.processorFee ?? 0), net: sum((r) => r.net) };
};
