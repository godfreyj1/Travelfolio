/** Customers are grouped from orders by email address; there is no separate customer record. */
import { createHash } from "crypto";
import { ledger } from "./billing";
import { listOrders, mutateOrders } from "./store";
import type { Order } from "./types";

/** Used in page addresses so email addresses don't end up in server logs. */
export const customerId = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 16);

export interface Customer {
  id: string;
  name: string;
  email: string;
  nationality: string;
  orders: Order[]; // newest first
  paid: { EUR: number; ZAR: number }; // real money, after refunds
}

export async function listCustomers(): Promise<Customer[]> {
  const out = new Map<string, Customer>();
  for (const o of await listOrders()) {
    if (!o.details?.email) continue;
    const id = customerId(o.details.email);
    const c = out.get(id) ?? { id, name: o.details.name, email: o.details.email, nationality: o.details.nationality, orders: [], paid: { EUR: 0, ZAR: 0 } };
    c.orders.push(o);
    for (const p of ledger([o])) if (p.mode === "live") c.paid[p.currency] += p.amount - p.refunded;
    out.set(id, c);
  }
  return [...out.values()];
}

/**
 * Removes a person's details from their orders. Payment records keep the name
 * and amounts, because payment records usually have to be kept for tax.
 */
export async function eraseCustomer(id: string): Promise<number> {
  return mutateOrders((all) => {
    const mine = Object.values(all).filter((o) => o.details?.email && customerId(o.details.email) === id);
    if (!mine.length) throw new Error("No customer found.");
    if (mine.some((o) => ["paid", "drafted", "in_review"].includes(o.status))) throw new Error("This customer has a Blueprint in progress. Publish or refund it first.");
    if (mine.some((o) => o.invoiceRequest?.status === "open" && !o.invoice?.number)) throw new Error("This customer is waiting for an invoice. Issue or decline it first.");
    for (const o of mine) {
      delete o.invoiceRequest; // the invoicing system holds its own copy
      o.details = { ...o.details!, name: "Erased", email: "", nationality: "", secondNationality: undefined, notes: undefined };
      delete o.emailRequestedAt;
      delete o.reviewerNotes;
      delete o.entry; // written for the traveller's nationality
    }
    return mine.length;
  });
}
