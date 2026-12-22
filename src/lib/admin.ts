import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { forwardedIp } from "./ratelimit";
import { can, readSession, type Permission, type StaffMember } from "./staff";

export const ADMIN_COOKIE = "tf_admin";

/** The signed-in staff member, or null. Checked against the staff list on every request. */
export async function currentStaff(): Promise<StaffMember | null> {
  // Read cookies first so pages using this are always rendered per request.
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  const who = token ? await readSession(token) : null;
  return who && agentPlaceOk(who, forwardedIp(await headers())) ? who : null;
}

/** CALL_CENTRE_IPS, when set, stops call centre accounts working anywhere but the call centre. */
export function agentPlaceOk(who: StaffMember, ip: string): boolean {
  const allowed = (process.env.CALL_CENTRE_IPS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return who.role !== "agent" || !allowed.length || allowed.includes(ip);
}

/** The first page this person is allowed to open. */
export const homeOf = (who: StaffMember) => (can(who, "orders") ? "/admin" : "/admin/calls");

/** Staff who may look at any order. Call centre agents may not. */
export async function isAdmin(): Promise<boolean> {
  return can(await currentStaff(), "orders");
}

/** For pages: sends people without access to the sign-in page or their own first page. */
export async function requirePage(p: Permission): Promise<StaffMember> {
  const who = await currentStaff();
  if (!who) redirect("/admin/login");
  if (!can(who, p)) redirect(homeOf(who));
  return who;
}

export async function requireStaff(): Promise<StaffMember> {
  const who = await currentStaff();
  if (!who) redirect("/admin/login");
  return who;
}

/** For server actions and routes: throws when the person isn't allowed. */
export async function requireCan(p: Permission): Promise<StaffMember> {
  const who = await currentStaff();
  if (!who) throw new Error("You've been signed out. Sign in again.");
  if (!can(who, p)) throw new Error("Your account isn't allowed to do this.");
  return who;
}
