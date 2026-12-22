/**
 * Order storage. A JSON file is enough for the €20k test phase on a single
 * server (DATA_DIR). Swap for Postgres before running on serverless hosts,
 * where the filesystem is not persistent.
 */
import { randomBytes } from "crypto";
import { mutateJson, readJson } from "./jsonfile";
import type { Order } from "./types";

const FILE = "orders.json";
type Orders = Record<string, Order>;

export function newId() {
  return randomBytes(9).toString("base64url");
}

export async function getOrder(id: string): Promise<Order | null> {
  const all = await readJson<Orders>(FILE, {});
  return Object.hasOwn(all, id) ? all[id] : null;
}

export async function listOrders(): Promise<Order[]> {
  return Object.values(await readJson<Orders>(FILE, {})).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Runs a change that must see and update orders as one step (receipt numbers, refund limits). */
export function mutateOrders<R>(fn: (all: Orders) => R): Promise<R> {
  return mutateJson<Orders, R>(FILE, {}, fn);
}

export function saveOrder(order: Order): Promise<Order> {
  return mutateOrders((all) => (all[order.id] = order));
}

/** Pass a function when the change depends on the order's current state. */
export function updateOrder(id: string, patch: Partial<Order> | ((current: Order) => Partial<Order>)): Promise<Order | null> {
  return mutateOrders((all) => {
    if (!Object.hasOwn(all, id)) return null;
    return (all[id] = { ...all[id], ...(typeof patch === "function" ? patch(all[id]) : patch) });
  });
}
