/** The codes this company uses in Cegid Primavera, edited on /admin/settings. */
import type { VatTreatment } from "./types";

export interface PrimaveraSettings {
  on: boolean; // send real sales automatically
  from: string; // first day to send, so earlier sales invoiced another way aren't invoiced again
  saleType: string;
  refundType: string;
  series: string;
  customer: string; // the general customer; the buyer's own details go on the document
  payment: string; // how it was paid
  blueprint: string; // article codes
  assisted: string;
  vatCodes: Partial<Record<VatTreatment, string>>;
  /** Which way round Primavera writes a rate, for every currency other than the euro. Those sales wait until this is known. */
  rand: "wait" | "rand_per_euro" | "euro_per_rand";
}
export const DEFAULT_PRIMAVERA: PrimaveraSettings = { on: false, from: "", saleType: "FR", refundType: "NC", series: "", customer: "", payment: "", blueprint: "", assisted: "", vatCodes: {}, rand: "wait" };
