/**
 * Order storage. A JSON file is enough for the €20k test phase on a single
 * server (DATA_DIR). Swap for Postgres before running on serverless hosts,
 * where the filesystem is not persistent.
 */
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import type { Order } from "./types";

const DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const FILE = path.join(DIR, "orders.json");
let lock: Promise<unknown> = Promise.resolve();

async function readAll(): Promise<Record<string, Order>> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}

async function writeAll(all: Record<string, Order>) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(all, null, 2));
  await fs.rename(tmp, FILE);
}

function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = lock.then(fn, fn);
  lock = next.catch(() => undefined);
  return next;
}

export function newId() {
  return randomBytes(9).toString("base64url");
}

export async function getOrder(id: string): Promise<Order | null> {
  return (await readAll())[id] ?? null;
}

export async function listOrders(): Promise<Order[]> {
  return Object.values(await readAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function saveOrder(order: Order): Promise<Order> {
  return serial(async () => {
    const all = await readAll();
    all[order.id] = order;
    await writeAll(all);
    return order;
  });
}

export function updateOrder(id: string, patch: Partial<Order>): Promise<Order | null> {
  return serial(async () => {
    const all = await readAll();
    if (!all[id]) return null;
    all[id] = { ...all[id], ...patch };
    await writeAll(all);
    return all[id];
  });
}
