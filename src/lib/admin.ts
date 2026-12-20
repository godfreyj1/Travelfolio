import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "crypto";

export const ADMIN_COOKIE = "tf_admin";

export function adminToken(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return createHash("sha256").update(`travelfolio-admin:${pw}`).digest("hex");
}

export async function isAdmin(): Promise<boolean> {
  // Read cookies first so pages using this are always rendered per request.
  const got = (await cookies()).get(ADMIN_COOKIE)?.value ?? "";
  const expected = adminToken();
  if (!expected) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
