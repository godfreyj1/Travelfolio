import { ADMIN_COOKIE, adminToken } from "@/lib/admin";

export async function POST(req: Request) {
  const form = await req.formData();
  const token = adminToken();
  const url = new URL(req.url);
  if (!token || form.get("password") !== process.env.ADMIN_PASSWORD) {
    return Response.redirect(new URL("/admin/login?error=1", url), 303);
  }
  const res = Response.redirect(new URL("/admin", url), 303);
  const headers = new Headers(res.headers);
  headers.append("Set-Cookie", `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${url.protocol === "https:" ? "; Secure" : ""}`);
  return new Response(null, { status: 303, headers });
}
