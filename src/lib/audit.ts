/** Activity log: who did what in the admin area. One JSON object per line. */
import { promises as fs } from "fs";
import path from "path";
import { dataDir, serial } from "./jsonfile";
import type { StaffMember } from "./staff";

export interface AuditEntry {
  at: string;
  by: string;
  byId: string;
  action: string;
  orderId?: string;
}

const file = () => path.join(/*turbopackIgnore: true*/ dataDir(), "activity.jsonl");

export function audit(who: StaffMember | "system", action: string, orderId?: string): Promise<void> {
  const by = who === "system" ? { by: "System", byId: "system" } : { by: who.name, byId: who.id };
  const entry: AuditEntry = { at: new Date().toISOString(), ...by, action, orderId };
  return serial("activity.jsonl", async () => {
    await fs.mkdir(dataDir(), { recursive: true });
    await fs.appendFile(file(), `${JSON.stringify(entry)}\n`, { mode: 0o600 });
  });
}

/** Newest first. */
export async function readAudit(limit: number, orderId?: string): Promise<AuditEntry[]> {
  let text = "";
  try {
    text = await fs.readFile(file(), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const out: AuditEntry[] = [];
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    if (!lines[i]) continue;
    try {
      const e = JSON.parse(lines[i]) as AuditEntry;
      if (!orderId || e.orderId === orderId) out.push(e);
    } catch { /* a line cut short by a crash */ }
  }
  return out;
}
