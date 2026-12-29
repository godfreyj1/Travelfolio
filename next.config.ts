import type { NextConfig } from "next";

const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

/**
 * Sent with every page. Next.js puts small scripts in the page itself, so inline scripts have to be allowed;
 * everything else must come from our own address. Payment pages open on Stripe's site, not inside ours.
 */
const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // `next dev` needs more than this policy allows.
  ...(process.env.NODE_ENV === "production" ? [
    { key: "Strict-Transport-Security", value: "max-age=31536000" },
    { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
  ] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The public site and the admin area have separate root layouts, so "not found" needs its own page.
  experimental: { globalNotFound: true },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      // Orders, paid Blueprints and the admin area stay out of search results, in every language.
      ...["order", "blueprint", "shared", "admin", "api"].map((p) => ({ source: `/:lang(en|pt|br)?/${p}/:path*`, headers: noindex })),
      // So does the temporary Render address, or Google would list the site twice once it has its own domain.
      { source: "/:path*", has: [{ type: "host" as const, value: "(?:.*)\\.onrender\\.com" }], headers: noindex },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
