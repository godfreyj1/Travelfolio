import { HTML_LANG, isPortuguese, type Lang } from "./i18n";

/** Business days follow South African time (UTC+2 all year). */
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit", day: "2-digit" });
const full = (lang: Lang) => new Intl.DateTimeFormat(HTML_LANG[lang], { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const SHORT = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

const LISBON = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
/** Invoicing days follow Portuguese time, because the invoices are issued there. */
export const invoicingDay = (iso: string | Date) => LISBON.format(new Date(iso));

/** YYYY-MM-DD in South African time. */
export const dayOf = (iso: string | Date) => DAY.format(new Date(iso));
export const today = () => dayOf(new Date());
const FULL = { en: full("en"), pt: full("pt"), br: full("br") };
export const dateTime = (iso: string, lang: Lang = "en") => FULL[lang].format(new Date(iso));
const notice = (lang: Lang) => new Intl.DateTimeFormat(HTML_LANG[lang], { timeZone: "Europe/Lisbon", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const NOTICE = { en: notice("en"), pt: notice("pt"), br: notice("br") };
/** Portuguese time, named, for emails that prove when something happened: the cancel deadline follows it. */
export const noticeTime = (iso: string, lang: Lang) => `${NOTICE[lang].format(new Date(iso))} (${isPortuguese(lang) ? "hora de Lisboa" : "Lisbon time"})`;
export const shortDay = (day: string) => SHORT.format(new Date(`${day}T00:00:00Z`));
export const hoursSince = (iso: string) => Math.round((Date.now() - new Date(iso).getTime()) / 36e5);

/** Brazilians write 13/04/2027; the other languages show 2027-04-13. A time after the date is kept. */
export const dayMonthYear = (iso: string, lang: Lang) => (lang === "br" ? iso.replace(/^(\d{4})-(\d\d)-(\d\d)/, "$3/$2/$1") : iso);

/** YYYY-MM-DD, n days later. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
