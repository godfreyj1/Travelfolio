import { ADMIN_COOKIE } from "@/lib/admin";
import { seeOther } from "@/lib/http";

export async function POST() {
  return seeOther("/admin/login", { "Set-Cookie": `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
}
