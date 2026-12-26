import { existsSync } from "fs";
import path from "path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { DEFAULT_FEES } from "./currency";
import { pageMeta, PUBLIC_PAGES, schemaPrices, serviceSchema } from "./seo";

const saved = { ...PUBLIC_PAGES };
beforeEach(() => vi.stubEnv("PUBLIC_BASE_URL", "https://example.com/"));
afterEach(() => { vi.unstubAllEnvs(); Object.assign(PUBLIC_PAGES, saved); });

it("uses the site's own address for canonicals, the sitemap and robots", () => {
  expect(pageMeta("/", { title: "t", description: "d" }).alternates?.canonical).toBe("https://example.com/");
  expect(pageMeta("/sample", { title: "t", description: "d" }).alternates?.canonical).toBe("https://example.com/sample");
  expect(sitemap().map((p) => p.url)).toContain("https://example.com/invoice");
  expect(robots().sitemap).toBe("https://example.com/sitemap.xml");
});

it("links the languages of a page only once it has more than one", () => {
  PUBLIC_PAGES["/sample"] = ["en"];
  expect(pageMeta("/sample", { title: "t", description: "d" }).alternates?.languages).toBeUndefined();
  PUBLIC_PAGES["/"] = ["en", "pt"];
  const pt = pageMeta("/", { title: "t", description: "d" }, "pt");
  expect(pt.alternates).toEqual({
    canonical: "https://example.com/pt",
    languages: { en: "https://example.com/", pt: "https://example.com/pt", "x-default": "https://example.com/" },
  });
  expect(sitemap().map((p) => p.url)).toContain("https://example.com/pt");
  PUBLIC_PAGES["/"] = ["en", "pt", "br"];
  expect(pageMeta("/", { title: "t", description: "d" }, "br").alternates).toMatchObject({ canonical: "https://example.com/br", languages: { "pt-BR": "https://example.com/br" } });
});

it("never lists private pages", () => {
  expect(sitemap().filter((p) => /order|blueprint|admin|api/.test(p.url))).toEqual([]);
});

it("gives Google the same prices as the site, in every currency", () => {
  const p = schemaPrices(DEFAULT_FEES);
  const { offers } = serviceSchema([{ name: "Short", description: "", prices: p.short }], "d");
  expect(offers.map((o) => [o.price, o.priceCurrency])).toEqual([[490, "ZAR"], [29, "EUR"], [49, "AUD"], [149, "BRL"]]);
});

it("has the images the metadata points at", () => {
  for (const f of ["og.png", "logo.png"]) expect(existsSync(path.join(process.cwd(), "public", f))).toBe(true);
});
