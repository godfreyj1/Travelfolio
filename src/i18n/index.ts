/** Server side: all the texts. Browser code gets its texts from LangProvider instead. */
import { translatorFor, type Lang, type Translate } from "@/lib/i18n";
import { PT_FORMS } from "./pt-forms";
import { PT_CITIES } from "./pt-cities";
import { PT_PAGES } from "./pt-pages";

const PT = { ...PT_CITIES, ...PT_FORMS, ...PT_PAGES };

export const translator = (lang: Lang): Translate => translatorFor(lang === "pt" ? PT : undefined);
/** The texts a page's browser code needs. */
export const browserMessages = (lang: Lang) => (lang === "pt" ? PT_FORMS : undefined);
