/** Customers are grouped from orders by email address; there is no separate customer record. */
import { createHash } from "crypto";
import { ledger, paymentsOf } from "./billing";
import { refundDue } from "./cancel";
import { needsCall } from "./calls";
import { readExports, saleDay } from "./invoicing";
import { listOrders, mutateOrders } from "./store";
import type { Currency, Order } from "./types";

/** Used in page addresses so email addresses don't end up in server logs. */
export const customerId = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 16);

export interface Customer {
  id: string;
  name: string;
  email: string;
  nationality: string;
  orders: Order[]; // newest first
  paid: Record<Currency, number>; // real money, after refunds
}

export async function listCustomers(): Promise<Customer[]> {
  const out = new Map<string, Customer>();
  for (const o of await listOrders()) {
    if (!o.details?.email) continue;
    const id = customerId(o.details.email);
    const c = out.get(id) ?? { id, name: o.details.name, email: o.details.email, nationality: o.details.nationality, orders: [], paid: { EUR: 0, ZAR: 0, AUD: 0, BRL: 0 } };
    c.orders.push(o);
    for (const p of ledger([o])) if (p.mode === "live") c.paid[p.currency] += p.amount - p.refunded;
    out.set(id, c);
  }
  return [...out.values()];
}

/**
 * Removes a person's details from their orders. Payment records keep the name,
 * the amounts and the proof of country, because tax rules require keeping them.
 */
export async function eraseCustomer(id: string): Promise<number> {
  const exported = await readExports();
  return mutateOrders((all) => {
    const mine = Object.values(all).filter((o) => o.details?.email && customerId(o.details.email) === id);
    if (!mine.length) throw new Error("No customer found.");
    if (mine.some((o) => ["paid", "needs_choice", "drafted", "in_review"].includes(o.status))) throw new Error("This customer has a Blueprint in progress. Publish or refund it first.");
    if (mine.some(needsCall)) throw new Error("This customer is waiting for their assisted booking. Finish or refund it first.");
    if (mine.some((o) => o.invoiceRequest?.status === "open")) throw new Error("This customer is waiting for their invoice. Send or decline it first.");
    if (mine.some((o) => paymentsOf(o).some((p) => p.mode === "live" && !p.invoiceNo && !exported[saleDay(p)]))) throw new Error("This customer has a sale that hasn't been handed over for invoicing yet. Download that day's sales first.");
    if (mine.some((o) => refundDue(o))) throw new Error("This customer cancelled and is waiting for a refund. Make it first.");
    for (const o of mine) {
      if (o.cancellation) o.cancellation = { ...o.cancellation, name: "Erased" };
      for (const a of o.attempts ?? []) delete a.place; // unpaid checkouts; paid ones keep theirs as VAT proof
      delete o.invoiceRequest; // the invoicing system holds its own copy
      o.details = { ...o.details!, name: "Erased", email: "", nationality: "", secondNationality: undefined, country: "", business: undefined, notes: undefined, billing: undefined, phone: undefined, callTime: undefined };
      if (o.call) o.call = { ...o.call, log: [], doneAt: o.call.doneAt ?? new Date().toISOString() };
      delete o.emailRequestedAt;
      delete o.reminder;
      delete o.reviewerNotes;
      if (o.change) delete o.change.before; // holds the first plan's notes
      delete o.entry; // written for the traveller's nationality
    }
    return mine.length;
  });
}
