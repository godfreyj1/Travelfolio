import type { MetadataRoute } from "next";
import { languagesOf, pageUrl, PUBLIC_PAGES } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.entries(PUBLIC_PAGES).flatMap(([path, locales]) =>
    locales.map((l) => ({ url: pageUrl(path, l), alternates: { languages: languagesOf(path) } })));
}
