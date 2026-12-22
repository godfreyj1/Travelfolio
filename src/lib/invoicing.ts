/**
 * Invoice requests and the hand-over to the invoicing system. Travelfolio only
 * issues proofs of payment; official invoices come from certified software.
 */
import { bookingRefOf, ledger, paymentsOf, refundable, vatInside, type LedgerRow } from "./billing";
import { mutateOrders } from "./store";
import type { InvoiceRequest, Order } from "./types";

const plain = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export type RequestOutcome = "ok" | "not_found" | "refunded" | "in_progress" | "issued";

/**
 * Needs both the reference and the checkout email. A mismatch on either gives
 * the same answer, so nobody can use the form to find out who has booked.
 */
export function requestInvoice(ref: string, email: string, details: Omit<InvoiceRequest, "requestedAt" | "status">): Promise<{ outcome: RequestOutcome; orderId?: string }> {
  return mutateOrders((all) => {
    const mail = email.trim().toLowerCase();
    const o = Object.values(all).find((x) => paymentsOf(x).length > 0 && x.details?.email && x.details.email.toLowerCase() === mail
      && (x.bookingRef ? plain(x.bookingRef) === plain(ref) : x.id === ref.trim()));
    if (!o) return { outcome: "not_found" };
    if (o.invoice?.number) return { outcome: "issued" };
    if (o.invoiceRequest?.status === "open" && o.invoice?.exportedAt) return { outcome: "in_progress" };
    if (paymentsOf(o).every((p) => refundable(o, p) <= 0)) return { outcome: "refunded" };
    o.invoiceRequest = { ...details, requestedAt: new Date().toISOString(), status: "open" };
    // If the sale was already handed over without these details, hand it over again.
    if (o.invoice?.exportedAt) o.invoice = { resend: true };
    return { outcome: "ok", orderId: o.id };
  });
}

export interface InvoiceRow { order: Order; payment: LedgerRow; sentBefore?: boolean }
export type InvoiceView = "requests" | "sales" | "issued";

export const isRequested = (o: Order) => o.invoiceRequest?.status === "open" && !o.invoice?.number;

/** One row per payment. "sales" is every payment that has no invoice yet, asked for or not. */
export function invoiceRows(orders: Order[], view: InvoiceView, live: boolean): InvoiceRow[] {
  return orders
    .filter((o) => (view === "issued" ? o.invoice?.number : view === "requests" ? isRequested(o) : !o.invoice?.number))
    .flatMap((order) => ledger([order]).map((payment) => ({ order, payment })))
    .filter((r) => (r.payment.mode === "live") === live)
    .sort((a, b) => a.payment.paidAt.localeCompare(b.payment.paidAt));
}

/** Rows to hand over, marked as downloaded in the same step so two people can't take the same ones. */
export function takeForExport(view: "requests" | "sales", live: boolean, again: boolean): Promise<InvoiceRow[]> {
  return mutateOrders((all) => {
    const rows = invoiceRows(Object.values(all), view, live).filter((r) => again || !r.order.invoice?.exportedAt);
    const now = new Date().toISOString();
    for (const r of rows) r.sentBefore = Boolean(r.order.invoice?.exportedAt || r.order.invoice?.resend);
    for (const { order } of rows) order.invoice = { exportedAt: now };
    return rows;
  });
}

export const EXPORT_COLUMNS = [
  "Booking reference", "Proof of payment", "Paid on", "Customer asked for invoice", "Invoice name", "Tax number", "Address", "Country", "Email", "Description",
  "Quantity", "Currency", "Amount paid (VAT included)", "VAT rate %", "Amount before VAT", "VAT amount", "Refunded", "Payment company", "Payment reference", "Customer note", "In an earlier download",
];

export function exportRow({ order: o, payment: p, sentBefore }: InvoiceRow, day: (iso: string) => string, product: string) {
  const r = o.invoiceRequest?.status === "open" ? o.invoiceRequest : undefined;
  const rate = p.seller?.vatRate ?? 0;
  const vat = rate ? vatInside(p.amount, rate) : 0;
  return [
    bookingRefOf(o), p.receiptNo, day(p.paidAt), r ? "yes" : "no", r?.name ?? p.customerName, r?.taxNumber, r?.address.replace(/\s*\n\s*/g, ", "), r?.country, p.email, product,
    1, p.currency, p.amount, rate, Math.round((p.amount - vat) * 100) / 100, vat, p.refunded, p.processor, p.ref, r?.note, sentBefore ? "yes, check it isn't invoiced already" : "no",
  ];
}

export async function recordInvoice(orderId: string, number: string): Promise<void> {
  await mutateOrders((all) => {
    const o = Object.hasOwn(all, orderId) ? all[orderId] : null;
    if (!o || !paymentsOf(o).length) throw new Error("That order has no payment.");
    const other = Object.values(all).find((x) => x.id !== orderId && x.invoice?.number?.toLowerCase() === number.toLowerCase());
    if (other) throw new Error(`Invoice ${number} is already recorded for ${bookingRefOf(other)}.`);
    o.invoice = { ...o.invoice, number, issuedAt: o.invoice?.issuedAt ?? new Date().toISOString() };
  });
}

export async function declineInvoice(orderId: string): Promise<void> {
  await mutateOrders((all) => {
    const o = Object.hasOwn(all, orderId) ? all[orderId] : null;
    if (!o?.invoiceRequest || !isRequested(o)) throw new Error("There is no open request on this order.");
    o.invoiceRequest.status = "declined";
  });
}
