/**
 * A read-only page for travel companions. It has its own random address, because the trip page's address also
 * opens the customer's name and proof of payment. It shows the free preview before payment and the full plan after.
 */
import { randomBytes } from "crypto";
import { isUnpaid } from "./billing";
import { isDelivered } from "./deliver";
import { listOrders, updateOrder } from "./store";
import { isExpired } from "./unpaid";
import type { Order } from "./types";

/** What companions may see now, or null. A cancelled, refunded or waiting order shows nothing. */
export function sharedView(o: Order | null | undefined): "preview" | "full" | null {
  if (!o?.options?.length || o.cancellation) return null;
  if (isDelivered(o)) return "full";
  return isUnpaid(o) && !isExpired(o) ? "preview" : null;
}

/** The same address every time, so a link that was already sent keeps working. */
export async function shareKeyFor(id: string): Promise<string | null> {
  const o = await updateOrder(id, (x) => (x.shareKey || !sharedView(x) ? {} : { shareKey: randomBytes(12).toString("base64url") }));
  return sharedView(o) ? o!.shareKey! : null;
}

export async function findShared(key: string): Promise<Order | null> {
  const o = (await listOrders()).find((x) => x.shareKey && x.shareKey === key);
  return sharedView(o) ? o! : null;
}
