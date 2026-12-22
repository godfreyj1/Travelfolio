import { HTML_LANG, plain, type Lang, type Translate } from "./i18n";
import type { LegTimes } from "./types";

export function dateLabel(iso: string, lang: Lang = "en") {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(HTML_LANG[lang], { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "07:40" -> "around 07:30", rounded to the nearest half hour for the masked preview. */
export function approx(hhmm: string, t: Translate = plain) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = Math.round((h * 60 + m) / 30) * 30;
  const hh = Math.floor((total % 1440) / 60);
  return t("around {time}", { time: `${String(hh).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}` });
}

export function stopsLabel(n: number, t: Translate = plain) {
  return n === 0 ? t("Direct") : t(n > 1 ? "{n} stops" : "{n} stop", { n });
}

export function legSummary(l: LegTimes, exact: boolean, lang: Lang = "en", t: Translate = plain) {
  const at = exact ? (x: string) => x : (x: string) => approx(x, t);
  const next = l.arriveDayOffset > 0 ? ` ${t("(+{n} day)", { n: l.arriveDayOffset })}` : "";
  const conn = l.minConnectionMinutes ? `, ${t("shortest connection")} ${Math.floor(l.minConnectionMinutes / 60)}h${String(l.minConnectionMinutes % 60).padStart(2, "0")}` : "";
  return `${dateLabel(l.date, lang)} · ${t("departs")} ${at(l.depart)} · ${t("arrives")} ${at(l.arrive)}${next} · ${stopsLabel(l.stops, t)}${exact ? conn : ""}`;
}
