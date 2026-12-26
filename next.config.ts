import type { NextConfig } from "next";

const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  // The public site and the admin area have separate root layouts, so "not found" needs its own page.
  experimental: { globalNotFound: true },
  async headers() {
    return [
      // Orders, paid Blueprints and the admin area stay out of search results, in every language.
      ...["order", "blueprint", "admin", "api"].map((p) => ({ source: `/:lang(en|pt|br)?/${p}/:path*`, headers: noindex })),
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
