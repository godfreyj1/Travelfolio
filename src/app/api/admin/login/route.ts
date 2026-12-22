import { ADMIN_COOKIE, agentPlaceOk, homeOf } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { seeOther } from "@/lib/http";
import { allow, clearLimit, clientIp } from "@/lib/ratelimit";
import { authenticate, createSession, ownerPassword, SESSION_HOURS } from "@/lib/staff";

export async function POST(req: Request) {
  const key = `login:${clientIp(req)}`;
  if (!allow(key, 10, 15 * 60_000)) return seeOther("/admin/login?error=wait");
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim();
  const who = await authenticate(email, String(form.get("password") ?? ""));
  if (!who) return seeOther(`/admin/login?error=${email ? "1" : ownerPassword() ? "owner" : "unset"}`);
  if (!agentPlaceOk(who, clientIp(req))) return seeOther("/admin/login?error=place");
  clearLimit(key);
  await audit(who, "Signed in");
  // nginx passes the visitor's real protocol on; the app itself only sees http.
  const https = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol).startsWith("https");
  return seeOther(homeOf(who), { "Set-Cookie": `${ADMIN_COOKIE}=${await createSession(who.id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_HOURS * 3600}${https ? "; Secure" : ""}` });
}
