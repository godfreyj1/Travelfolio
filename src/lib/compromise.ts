/** Where a plan falls short of the request, and how we say so. Shared by the budget check, the preview and the paid order. */
import type { Translate } from "./i18n";
import { CABIN_LABEL, CABINS } from "./labels";
import { homeLevel, wantsHome } from "./stay";
import type { BudgetCheckInput, Cabin, Compromise, PlanOption } from "./types";

/** Where a plan falls short of what the customer asked for. */
export function compromisesOf(check: BudgetCheckInput, plan?: PlanOption): Compromise[] {
  if (!plan) return [];
  const out: Compromise[] = [];
  if (plan.underCapBy < 0) out.push({ kind: "budget", over: -plan.underCapBy });
  const lower = (way: "out" | "home", asked: Cabin, offered: Cabin) => {
    if (CABINS.indexOf(offered) < CABINS.indexOf(asked)) out.push({ kind: "cabin", way, asked, offered });
  };
  lower("out", check.cabin, plan.flight.cabinOut);
  lower("home", check.returnCabin ?? check.cabin, plan.flight.cabinBack);
  const asked = check.hotelStars ?? 3;
  const offered = Math.min(...plan.hotels.map((h) => Math.round(h.stars)));
  if (offered < asked) out.push({ kind: wantsHome(check) ? "home" : "hotel", asked, offered });
  return out;
}

export function compromiseText(c: Compromise, t: Translate, money: (n: number) => string): string {
  if (c.kind === "budget") return t("The total is {amount} over your cap.", { amount: money(c.over) });
  if (c.kind === "hotel") return t("Hotels are {offered}-star, not {asked}-star.", { offered: c.offered, asked: c.asked });
  if (c.kind === "home") return t("The apartment or house is at {offered}, not {asked}.", { offered: t(homeLevel(c.offered)), asked: t(homeLevel(c.asked)) });
  const cabins = { offered: t(CABIN_LABEL[c.offered]), asked: t(CABIN_LABEL[c.asked]) };
  return c.way === "out" ? t("The outbound flight is in {offered}, not {asked}.", cabins) : t("The flight home is in {offered}, not {asked}.", cabins);
}
