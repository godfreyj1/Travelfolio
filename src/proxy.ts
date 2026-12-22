/** Serves each public page in the visitor's language. See docs/LANGUAGES.md. */
import { NextResponse, type NextRequest } from "next/server";
import { countryOfIp } from "@/lib/geo";
import { LANG_COOKIE } from "@/lib/i18n";
import { preferPortuguese, routeFor } from "@/lib/language-choice";
import { forwardedIp } from "@/lib/ratelimit";

export function proxy(req: NextRequest) {
  const h = req.headers;
  const to = routeFor(req.nextUrl.pathname, () => (req.method === "GET" || req.method === "HEAD") && preferPortuguese({
    choice: req.cookies.get(LANG_COOKIE)?.value,
    userAgent: h.get("user-agent"),
    referer: h.get("referer"),
    host: h.get("x-forwarded-host") ?? h.get("host"),
    fetchDest: h.get("sec-fetch-dest"),
    country: () => countryOfIp(forwardedIp(h)),
  }));
  if (to.kind === "next") return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = to.path;
  if (to.kind === "rewrite") return NextResponse.rewrite(url);
  const res = NextResponse.redirect(url, to.permanent ? 308 : 307);
  // The answer depends on who is asking, so nothing in between may keep it.
  if (!to.permanent) res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  // Not for the admin area, the API, or files (anything with a dot, and generated images).
  matcher: ["/((?!api/|admin(?:/|$)|_next/|.*\\.|.*(?:opengraph|twitter)-image).*)"],
};
