/**
 * Small JSON files on persistent disk (DATA_DIR). Reads and writes to one file
 * are queued, and writes go to a temporary file first, so a crash can't leave
 * a half-written file. Works for one server process only.
 */
import { promises as fs } from "fs";
import path from "path";

export const dataDir = () => process.env.DATA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "data");

// Next.js can load this module more than once (pages and routes are bundled
// separately), so the queues live on globalThis to be shared by all copies.
const g = globalThis as typeof globalThis & { __tfLocks?: Map<string, Promise<unknown>> };
const locks = (g.__tfLocks ??= new Map());

export function serial<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(name) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(name, next.catch(() => undefined));
  return next;
}

/** Returns `fallback` only when the file doesn't exist. A damaged file throws, so it is never overwritten by accident. */
export async function readJson<T>(name: string, fallback: T): Promise<T> {
  let text: string;
  try {
    text = await fs.readFile(path.join(/*turbopackIgnore: true*/ dataDir(), name), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
  return JSON.parse(text) as T;
}

async function writeJson(name: string, data: unknown) {
  await fs.mkdir(dataDir(), { recursive: true });
  const file = path.join(/*turbopackIgnore: true*/ dataDir(), name);
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  await fs.rename(tmp, file);
}

/** Reads, changes and saves a file as one step. Nothing is saved if `fn` throws. */
export function mutateJson<T, R>(name: string, fallback: T, fn: (data: T) => R | Promise<R>): Promise<R> {
  return serial(name, async () => {
    const data = await readJson<T>(name, fallback);
    const result = await fn(data);
    await writeJson(name, data);
    return result;
  });
}
