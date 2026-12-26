/** Server side: all the texts. Browser code gets its texts from LangProvider instead. */
import { translatorFor, type Lang, type Messages, type Translate } from "@/lib/i18n";
import { BR_CITIES } from "./br-cities";
import { BR_FORMS } from "./br-forms";
import { BR_PAGES } from "./br-pages";
import { PT_FORMS } from "./pt-forms";
import { PT_CITIES } from "./pt-cities";
import { PT_PAGES } from "./pt-pages";

/** The Brazilian files hold only what differs, so a text missing there shows in European Portuguese, not English. */
const FORMS: Partial<Record<Lang, Messages>> = { pt: PT_FORMS, br: { ...PT_FORMS, ...BR_FORMS } };
const ALL: Partial<Record<Lang, Messages>> = {
  pt: { ...PT_CITIES, ...PT_FORMS, ...PT_PAGES },
  br: { ...PT_CITIES, ...PT_FORMS, ...PT_PAGES, ...BR_CITIES, ...BR_FORMS, ...BR_PAGES },
};

export const translator = (lang: Lang): Translate => translatorFor(ALL[lang]);
/** The texts a page's browser code needs. */
export const browserMessages = (lang: Lang) => FORMS[lang];
