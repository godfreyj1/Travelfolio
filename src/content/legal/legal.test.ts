import { expect, it } from "vitest";
import { COMPANY } from "@/lib/company";
import { LEGAL, type Block, type LegalPageName } from ".";

const pages: LegalPageName[] = ["privacy", "terms", "cookies"];
const shape = (b: Block) => (typeof b === "string" ? "text" : "list" in b ? `list ${b.list.length}` : `table ${b.rows.map((r) => r.length).join(",")} of ${b.head.length}`);
const textOf = (x: unknown) => JSON.stringify(x);

it.each(pages)("has the same sections and rows in both languages: %s", (p) => {
  const outline = (lang: "en" | "pt") => {
    const d = LEGAL[lang].pages[p];
    return { intro: d.intro.map(shape), sections: d.sections.map((s) => ({ id: s.id, body: s.body.map(shape) })) };
  };
  expect(outline("pt")).toEqual(outline("en"));
});

it("names the company on the terms and privacy pages", () => {
  for (const lang of ["en", "pt"] as const) for (const p of ["privacy", "terms"] as const) {
    for (const fact of [COMPANY.name, COMPANY.taxNumber, COMPANY.email]) expect(textOf(LEGAL[lang].pages[p])).toContain(fact);
  }
});

it("links only to pages that exist, with the English address", () => {
  for (const lang of ["en", "pt"] as const) {
    for (const [, to] of textOf(LEGAL[lang]).matchAll(/\]\((\/[^)]*)\)/g)) expect(["/privacy", "/terms", "/cookies", "/invoice", "/cancel"]).toContain(to);
  }
});
