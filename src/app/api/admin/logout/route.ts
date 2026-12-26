import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "@/lib/admin";
import { seeOther } from "@/lib/http";
import { endSession } from "@/lib/staff";

export async function POST() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (token) await endSession(token);
  return seeOther("/admin/login", { "Set-Cookie": `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
}
