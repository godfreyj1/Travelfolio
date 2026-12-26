/** Text of the legal pages. Strings may hold **bold** and [links](/terms); links within the site use the English address. */
export type Block = string | { list: string[] } | { head: string[]; rows: string[][] };

export interface Section { id: string; title: string; body: Block[] }
export interface LegalDoc { title: string; description: string; intro: Block[]; sections: Section[] }
export type LegalPageName = "privacy" | "terms" | "cookies";
export interface LegalTexts {
  updatedLabel: string;
  contents: string;
  draft: string;
  pages: Record<LegalPageName, LegalDoc>;
}

/** Change this whenever the text changes: the date, then .2, .3 and so on for more changes on one day. It is stored with each customer's agreement at checkout. */
export const LEGAL_VERSION = "2026-12-26.3";

/** Set to true once lawyers for Portugal, South Africa, Australia and Brazil have approved the text. Removes the draft notice. */
export const LAWYER_APPROVED = false;
