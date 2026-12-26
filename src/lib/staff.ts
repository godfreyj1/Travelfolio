/**
 * Staff accounts and roles. The ADMIN_PASSWORD in the server settings always
 * signs in as the owner, so the owner can't be locked out; everyone else gets
 * their own account on /admin/staff.
 */
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { dataDir, mutateJson, readJson } from "./jsonfile";
import { newId } from "./store";

export type Role = "owner" | "researcher" | "finance" | "agent";
export type Permission = "orders" | "review" | "customers" | "billing" | "analytics" | "manage" | "calls";

export const ROLES: Record<Role, { label: string; what: string; can: Permission[] }> = {
  owner: { label: "Owner", what: "Everything, including staff, settings and erasing customer data", can: ["orders", "review", "customers", "billing", "analytics", "manage", "calls"] },
  researcher: { label: "Trip support", what: "Fix and publish Blueprints that need a person", can: ["orders", "review"] },
  finance: { label: "Finance", what: "Payments, refunds, customers and analytics; can view orders but not edit Blueprints", can: ["orders", "customers", "billing", "analytics"] },
  agent: { label: "Call centre", what: "Assisted bookings only: takes a booking, calls the customer and records the result. Can't see emails, payments or other orders", can: ["calls"] },
};

export interface StaffRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  password: string; // scrypt "salt:hash"
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}
export type StaffMember = Pick<StaffRecord, "id" | "name" | "role">;

const FILE = "staff.json";
export const OWNER: StaffMember = { id: "owner", name: "Owner", role: "owner" };
export const SESSION_HOURS = 12;
export const MIN_PASSWORD = 12;

export const can = (s: StaffMember | null, p: Permission) => Boolean(s && ROLES[s.role].can.includes(p));

const readStaff = () => readJson<Record<string, StaffRecord>>(FILE, {});
export const listStaff = async () => Object.values(await readStaff()).sort((a, b) => a.name.localeCompare(b.name));

function hash(password: string, salt: string): Promise<string> {
  return new Promise((ok, fail) => scrypt(password, salt, 64, (e, key) => (e ? fail(e) : ok(key.toString("hex")))));
}
async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${await hash(password, salt)}`;
}
const same = (a: string, b: string) => {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
};
async function passwordMatches(password: string, stored: string) {
  const [salt, expected] = stored.split(":");
  return same(await hash(password, salt), expected);
}

export async function addStaff(input: { name: string; email: string; role: Role; password: string }): Promise<void> {
  const password = await hashPassword(input.password);
  await mutateJson<Record<string, StaffRecord>, void>(FILE, {}, (all) => {
    const email = input.email.toLowerCase();
    if (Object.values(all).some((s) => s.email === email)) throw new Error("Someone already uses that email address.");
    const id = newId();
    all[id] = { id, name: input.name, email, role: input.role, password, active: true, createdAt: new Date().toISOString() };
  });
}

export async function changeStaff(id: string, patch: { role?: Role; active?: boolean; password?: string }): Promise<string> {
  const password = patch.password ? await hashPassword(patch.password) : undefined;
  return mutateJson<Record<string, StaffRecord>, string>(FILE, {}, (all) => {
    if (!Object.hasOwn(all, id)) throw new Error("That account doesn't exist.");
    const s = all[id];
    if (patch.role) s.role = patch.role;
    if (patch.active !== undefined) s.active = patch.active;
    if (password) s.password = password;
    return s.name;
  });
}

/** The owner password, without the spaces or line breaks that slip in when it is pasted into a host's settings. */
export const ownerPassword = () => process.env.ADMIN_PASSWORD?.trim() || undefined;

/** Checks a sign-in. An empty email means the owner password. */
export async function authenticate(email: string, password: string): Promise<StaffMember | null> {
  if (!email) {
    const owner = ownerPassword();
    return owner && same(password.trim(), owner) ? OWNER : null;
  }
  const found = Object.values(await readStaff()).find((s) => s.email === email.toLowerCase());
  // Do the same work for unknown addresses so timing doesn't reveal who has an account.
  const ok = await passwordMatches(password, found?.password ?? `none:${"0".repeat(128)}`);
  if (!found || !ok || !found.active) return null;
  await mutateJson<Record<string, StaffRecord>, void>(FILE, {}, (all) => {
    if (all[found.id]) all[found.id].lastLoginAt = new Date().toISOString();
  });
  return found;
}

export async function checkPassword(id: string, password: string): Promise<boolean> {
  const s = (await readStaff())[id];
  return Boolean(s && (await passwordMatches(password, s.password)));
}

/** Random signing key, created on first use and kept in DATA_DIR. */
async function sessionKey(): Promise<string> {
  const file = path.join(/*turbopackIgnore: true*/ dataDir(), "session.key");
  try {
    return await fs.readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  await fs.mkdir(dataDir(), { recursive: true });
  try {
    await fs.writeFile(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e; // another request made it first
  }
  return fs.readFile(file, "utf8");
}

const sign = (key: string, text: string) => createHmac("sha256", key).update(text).digest("base64url");

/** The person behind a session, plus a marker that changes with their password so old sessions stop working. */
async function lookup(id: string): Promise<{ who: StaffMember; secret: string } | null> {
  if (id === OWNER.id) {
    const secret = ownerPassword();
    return secret ? { who: OWNER, secret } : null;
  }
  const all = await readStaff();
  const s = Object.hasOwn(all, id) ? all[id] : null;
  return s?.active ? { who: { id: s.id, name: s.name, role: s.role }, secret: s.password } : null;
}

export async function createSession(id: string): Promise<string> {
  const found = await lookup(id);
  if (!found) throw new Error("No such account");
  const key = await sessionKey();
  const body = Buffer.from(JSON.stringify({ id, exp: Date.now() + SESSION_HOURS * 36e5, v: sign(key, found.secret) })).toString("base64url");
  return `${body}.${sign(key, body)}`;
}

/** Signed out before they ran out: fingerprint -> when the session would have ended. */
const ENDED = "ended-sessions.json";
const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");

/** Signing out also ends the session here, so a copied cookie stops working. */
export async function endSession(token: string): Promise<void> {
  if (!(await readSession(token))) return;
  const { exp } = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString());
  await mutateJson<Record<string, number>, void>(ENDED, {}, (all) => {
    for (const [k, until] of Object.entries(all)) if (until < Date.now()) delete all[k];
    all[fingerprint(token)] = exp;
  });
}

export async function readSession(token: string): Promise<StaffMember | null> {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const key = await sessionKey();
  if (!same(mac, sign(key, body))) return null;
  const { id, exp, v } = JSON.parse(Buffer.from(body, "base64url").toString());
  if (exp < Date.now() || Object.hasOwn(await readJson<Record<string, number>>(ENDED, {}), fingerprint(token))) return null;
  const found = await lookup(id);
  return found && same(v, sign(key, found.secret)) ? found.who : null;
}
