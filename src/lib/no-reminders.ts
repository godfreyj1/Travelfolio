/** Addresses that want no more reminders. Only a coded form is kept, so the list can't be read as email addresses. */
import { createHash } from "crypto";
import { mutateJson, readJson } from "./jsonfile";

const FILE = "no-reminders.json";
type Stopped = Record<string, string>; // code: when they asked

export const addressCode = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
export const isAddressCode = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);

export const stoppedReminders = () => readJson<Stopped>(FILE, {});
export const stopReminders = (code: string) => mutateJson<Stopped, void>(FILE, {}, (all) => { all[code] ??= new Date().toISOString(); });
