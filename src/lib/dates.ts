/** Business days follow South African time (UTC+2 all year). */
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit", day: "2-digit" });
const FULL = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const SHORT = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

/** YYYY-MM-DD in South African time. */
export const dayOf = (iso: string | Date) => DAY.format(new Date(iso));
export const today = () => dayOf(new Date());
export const dateTime = (iso: string) => FULL.format(new Date(iso));
export const shortDay = (day: string) => SHORT.format(new Date(`${day}T00:00:00Z`));
export const hoursSince = (iso: string) => Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
