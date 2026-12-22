import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The public site and the admin area have separate root layouts, so "not found" needs its own page.
  experimental: { globalNotFound: true },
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
