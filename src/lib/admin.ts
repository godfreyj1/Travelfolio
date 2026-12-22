import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, readSession, type Permission, type StaffMember } from "./staff";

export const ADMIN_COOKIE = "tf_admin";

/** The signed-in staff member, or null. Checked against the staff list on every request. */
export async function currentStaff(): Promise<StaffMember | null> {
  // Read cookies first so pages using this are always rendered per request.
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return token ? readSession(token) : null;
}

export async function isAdmin(): Promise<boolean> {
  return Boolean(await currentStaff());
}

/** For pages: sends people without access to the sign-in page or the overview. */
export async function requirePage(p: Permission): Promise<StaffMember> {
  const who = await currentStaff();
  if (!who) redirect("/admin/login");
  if (!can(who, p)) redirect("/admin");
  return who;
}

/** For server actions and routes: throws when the person isn't allowed. */
export async function requireCan(p: Permission): Promise<StaffMember> {
  const who = await currentStaff();
  if (!who) throw new Error("You've been signed out. Sign in again.");
  if (!can(who, p)) throw new Error("Your account isn't allowed to do this.");
  return who;
}
