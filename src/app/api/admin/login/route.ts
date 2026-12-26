import { ADMIN_COOKIE, agentPlaceOk, homeOf } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { bodyBytes } from "@/lib/body";
import { seeOther } from "@/lib/http";
import { allow, clearLimit, clientIp, visitorKey } from "@/lib/ratelimit";
import { authenticate, createSession, ownerPassword, SESSION_HOURS } from "@/lib/staff";

export async function POST(req: Request) {
  const key = `login:${visitorKey(req)}`;
  if (!allow(key, 10, 15 * 60_000)) {
    // Once per address and never endlessly, so the owner sees an attack without the log filling up.
    if (allow(`${key}:noted`, 1, 15 * 60_000) && allow("login-noted", 20, 60 * 60_000)) await audit("system", "Sign-in blocked for 15 minutes after 10 wrong tries from one internet address");
    return seeOther("/admin/login?error=wait");
  }
  const bytes = await bodyBytes(req, 10_000);
  const form = bytes && (await new Response(bytes, { headers: { "Content-Type": req.headers.get("content-type") ?? "" } }).formData().catch(() => null));
  if (!form) return seeOther("/admin/login?error=1");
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
