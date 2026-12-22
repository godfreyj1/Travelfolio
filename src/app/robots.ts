import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/** Private pages aren't listed here: a crawler has to open them to see the "noindex" from next.config.ts. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${siteUrl()}/sitemap.xml` };
}
