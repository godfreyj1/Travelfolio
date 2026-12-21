import type { LegTimes } from "./types";

export function dateLabel(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "07:40" -> "around 07:30", rounded to the nearest half hour for the masked preview. */
export function approx(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = Math.round((h * 60 + m) / 30) * 30;
  const hh = Math.floor((total % 1440) / 60);
  return `around ${String(hh).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function stopsLabel(n: number) {
  return n === 0 ? "Direct" : `${n} stop${n > 1 ? "s" : ""}`;
}

export function legSummary(t: LegTimes, exact: boolean) {
  const at = exact ? (x: string) => x : approx;
  const next = t.arriveDayOffset > 0 ? ` (+${t.arriveDayOffset} day)` : "";
  const conn = t.minConnectionMinutes ? `, shortest connection ${Math.floor(t.minConnectionMinutes / 60)}h${String(t.minConnectionMinutes % 60).padStart(2, "0")}` : "";
  return `${dateLabel(t.date)} · departs ${at(t.depart)} · arrives ${at(t.arrive)}${next} · ${stopsLabel(t.stops)}${exact ? conn : ""}`;
}
