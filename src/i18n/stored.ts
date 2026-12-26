/**
 * Trip texts made by the planner (option titles, flight and hotel notes, tips, checks,
 * error messages). Orders keep them in English, which staff also work in, and they are
 * translated when shown. So one order reads correctly in every language.
 * A text that isn't listed here, such as one a colleague typed, is shown as it is.
 */
import { fmt } from "@/lib/currency";
import { dayMonthYear } from "@/lib/dates";
import { plain, type Lang, type Messages } from "@/lib/i18n";
import { isCityName } from "@/lib/world";
import { BR_CITIES } from "./br-cities";
import { BR_FORMS } from "./br-forms";
import { BR_PAGES } from "./br-pages";
import { BR_SIGHTS } from "./br-sights";
import { BR_STORED } from "./br-stored";
import { PT_CITIES } from "./pt-cities";
import { PT_FORMS } from "./pt-forms";
import { PT_PAGES } from "./pt-pages";
import { PT_SIGHTS } from "./pt-sights";
import { PT_STORED } from "./pt-stored";

type Portuguese = Exclude<Lang, "en">;

const CARS: Record<Portuguese, Messages> = {
  pt: { Mini: "Mini", Economy: "Económico", Compact: "Compacto", Intermediate: "Intermédio", SUV: "SUV", Premium: "Premium", "People carrier": "Monovolume" },
  br: { Mini: "Mini", Economy: "Econômico", Compact: "Compacto", Intermediate: "Intermediário", SUV: "SUV", Premium: "Premium", "People carrier": "Minivan" },
};
/** Places that take an article in both kinds of Portuguese; the rest have none (em Lisboa). */
const ARTICLE: Messages = {
  "Porto": "o", "Rio de Janeiro": "o", "Algarve (Faro)": "o", "Reino Unido": "o", "Japão": "o", "Brasil": "o", "Cairo": "o", "Recife": "o",
  "Cidade do México": "a", "Cidade do Panamá": "a", "Cidade da Guatemala": "a", "Cidade do Kuwait": "a", "Cidade de Ho Chi Minh": "a", "Baía de Ha Long": "a", "Madeira (Funchal)": "a",
  "Cidade do Cabo": "a", "África do Sul": "a", "Turquia": "a", "Tailândia": "a", "Tanzânia": "a",
  "Países Baixos": "os", "Emirados Árabes Unidos": "os", "Estados Unidos": "os",
};
const ARTICLES: Record<Portuguese, Messages> = {
  pt: { ...ARTICLE, "Dubai": "o", "Luxemburgo": "o", "Mónaco": "o", "Cidade do Quebeque": "a", "Haia": "a", "Corunha": "a", "Maurícia": "a" },
  br: { ...ARTICLE, "Cidade de Quebec": "a" },
};

const PT = { ...PT_CITIES, ...PT_FORMS, ...PT_PAGES, ...PT_SIGHTS, ...PT_STORED };
const TEXTS: Record<Portuguese, Messages> = { pt: PT, br: { ...PT, ...BR_CITIES, ...BR_FORMS, ...BR_PAGES, ...BR_SIGHTS, ...BR_STORED } };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Pieces with a fixed set of values, so that "{city} airport" can't swallow the car named in front of it. */
const PIECE: Messages = { "{gearbox}": "(manual|automatic)", "{city}": "([^:→()]+(?: \\([^():→]*\\))?)" };
/** Templates with the most fixed text come first, so a loose one like "{a} → {b}" can't win over an exact one. */
const PATTERNS = Object.keys(PT_STORED).filter((en) => en.includes("{")).map((en) => ({
  en,
  names: [...en.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
  re: new RegExp(`^${en.split(/(\{\w+\})/).map((x, i) => (i % 2 ? (PIECE[x] ?? "(.+?)") : escape(x))).join("")}$`),
  fixed: en.replace(/\{\w+\}/g, "").length,
  // Numbers must be numbers, so "{n} days" can't swallow a sentence.
  numeric: [...en.matchAll(/\{(\w+)\}/g)].map((m) => m[1] === "n" || m[1] === "k"),
})).sort((a, b) => b.fixed - a.fixed);

/** Lists and sentences are translated piece by piece, so an unknown piece doesn't hold back the rest. */
const SEPARATORS = [[" · ", " · "], [/(?<=[.!?])(?<!e\.g\.)\s+/, " "]] as const;

function translatorOf(lang: Portuguese) {
  const KNOWN = TEXTS[lang];
  const article = (place: string, bare: string, joined: string) => (ARTICLES[lang][place] ? `${joined}${ARTICLES[lang][place]} ${place}` : `${bare} ${place}`);
  const HOW: Record<string, (translated: string, english: string) => string> = {
    em: (p) => article(p, "em", "n"),
    de: (p) => article(p, "de", "d"),
    dia: (d) => `${/^(sábado|domingo)$/.test(d) ? "no" : "na"} ${d}`,
    // Brazilian only: "3 dias", "o iene (JPY)", "dos tipos A e B", "janeiro, fevereiro e junho".
    dias: (n) => `${n} ${n === "1" ? "dia" : "dias"}`,
    artigo: (x) => `${/^(libra|lira|rupia)/.test(x) ? "a" : "o"} ${x}`,
    tomada: (x) => `${x.startsWith("tipos") ? "dos" : "do"} ${x}`,
    lista: (x) => x.replace(/, ([^,]+)$/, " e $1"),
    car: (_, en) => CARS[lang][en] ?? en,
  };
  const money = (s: string) => (/^€[\d,]+$/.test(s) ? fmt(Number(s.slice(1).replace(/,/g, "")), "EUR", lang) : undefined);

  /** The translation of a stored text, or undefined when it isn't one we know. */
  function known(text: string): string | undefined {
    if (Object.hasOwn(KNOWN, text)) return KNOWN[text];
    if (isCityName(text)) return text;
    const amount = money(text);
    if (amount) return amount;
    const list = text.split(", ");
    if (list.length > 1 && !/, (manual|automatic)\b/.test(text)) { // the gearbox belongs to the car, not to a list
      const all = list.map(known);
      if (all.every((x) => x !== undefined)) return all.join(", ");
    }
    // "Uffizi Gallery (Florence)", also when either part has brackets of its own.
    if (text.endsWith(")")) for (let i = text.lastIndexOf(" ("); i > 0; i = text.lastIndexOf(" (", i - 1)) {
      const [thing, where] = [known(text.slice(0, i)), known(text.slice(i + 2, -1))];
      if (thing !== undefined && where !== undefined) return `${thing} (${where})`;
    }
    for (const p of PATTERNS) {
      const m = p.re.exec(text);
      if (!m || p.numeric.some((num, i) => num && !/^[\d.,–]+$/.test(m[i + 1]))) continue;
      if (p.names.some((name, i) => name === "city" && !isCityName(m[i + 1]))) continue;
      // Short templates fit many texts: only accept them where the pieces make sense.
      if (p.fixed <= 4 && !m.slice(1).some((v) => known(v) !== undefined)) continue;
      const values = Object.fromEntries(p.names.map((n, i) => [n, m[i + 1]]));
      return KNOWN[p.en].replace(/\{(\w+)(?:\|(\w+))?\}/g, (_, n: string, how?: string) => {
        const pt = translate(values[n]);
        return how ? HOW[how](pt, values[n]) : pt;
      });
    }
    return undefined;
  }

  function translate(text: string): string {
    if (Object.hasOwn(KNOWN, text)) return KNOWN[text];
    for (const [at, join] of SEPARATORS) {
      const parts = text.split(at);
      if (parts.length > 1) return parts.map(translate).join(join);
    }
    const whole = known(text);
    if (whole !== undefined) return whole;
    const problem = /^([\w.]+): (.+)$/.exec(text); // a form field we have no message for
    return problem && /^(origin|destination|stops|carHire|departDate|days|flexDays|cabin|returnCabin|adults|childAges|rooms|budget|currency|hotelStars|country)\b/.test(text) ? `Verifique os dados do formulário (${problem[1]}).` : text;
  }

  return translate;
}

const SAY: Record<Lang, (text: string) => string> = { en: (text) => plain(text), pt: translatorOf("pt"), br: translatorOf("br") };

/** Shows planner texts in the reader's language. */
const SHOWN: Record<Lang, (text: string) => string> = { en: (text) => dayMonthYear(SAY.en(text)), pt: (text) => dayMonthYear(SAY.pt(text)), br: (text) => dayMonthYear(SAY.br(text)) };
export const sayer = (lang: Lang) => SHOWN[lang];
