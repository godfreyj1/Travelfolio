/**
 * The site's two languages. English (UK) keeps the plain addresses (/sample); European
 * Portuguese has the same ones under /pt (/pt/sample). See docs/LANGUAGES.md.
 * Safe to import in browser code: the Portuguese texts themselves are in src/i18n.
 */
export type Lang = "en" | "pt";
export const LANGS: Lang[] = ["en", "pt"];
export const HTML_LANG: Record<Lang, string> = { en: "en-GB", pt: "pt-PT" };
export const LANG_NAME: Record<Lang, string> = { en: "English", pt: "Português" };
export const isLang = (x: unknown): x is Lang => x === "en" || x === "pt";
export const asLang = (x: unknown): Lang => (x === "pt" ? "pt" : "en");

/** Remembers a choice made with the language switch. Never set unless the visitor uses it. */
export const LANG_COOKIE = "lang";

/** The public address of a page in a language: ("pt", "/sample") -> "/pt/sample". */
export const href = (lang: Lang, path: string) => (lang === "en" ? path : path === "/" ? "/pt" : path.startsWith("/#") ? `/pt${path.slice(1)}` : `/pt${path}`);

/** The page without its language, whether given the public address or the internal one (/en/sample). */
export const barePath = (path: string) => path.replace(/^\/(en|pt)(?=\/|$)/, "") || "/";

export type Messages = Record<string, string>;
export type Translate = (english: string, values?: Record<string, string | number>) => string;

const fill = (s: string, values: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));

/** The English text is the key; a text with no translation stays in English. */
export const translatorFor = (messages?: Messages): Translate => (english, values = {}) => fill(messages?.[english] ?? english, values);
/** For code that also runs for staff, who work in English. */
export const plain = translatorFor();
