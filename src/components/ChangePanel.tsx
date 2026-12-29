import { translator } from "@/i18n";
import { CHANGE_DAYS, canRevert, changeUntil } from "@/lib/change";
import { addDays, dateTime } from "@/lib/dates";
import type { Lang } from "@/lib/i18n";
import { HOME_LEVEL, wantsHome } from "@/lib/stay";
import type { Order } from "@/lib/types";
import { ChangeForm, RevertButton } from "./DeliveryForms";

/** Offers the one free change, or says that it was made and offers the way back. */
export default function ChangePanel({ order, lang }: { order: Order; lang: Lang }) {
  const t = translator(lang);
  const until = changeUntil(order);
  const c = order.check;
  if (until) {
    const home = wantsHome(c);
    const levels = [2, 3, 4, 5].filter((n) => n !== c.hotelStars).map((n) => ({ value: n, label: home ? t(HOME_LEVEL[n]) : t("{n}-star stay", { n }) }));
    const today = new Date().toISOString().slice(0, 10);
    const dates = Array.from({ length: CHANGE_DAYS * 2 + 1 }, (_, i) => addDays(c.departDate, i - CHANGE_DAYS)).filter((d) => d !== c.departDate && d > today);
    return (
      <div className="card text-sm">
        <h2 className="font-semibold">{t("One free change")}</h2>
        <p className="mt-1 text-slate-700">{t("Until {date}, you can change the level of your stay, or move your dates by up to 3 days. The cities, trip length and travellers stay the same.", { date: dateTime(until, lang) })}</p>
        <p className="mt-1 text-slate-700">{t("We build a new plan at today's prices, and it replaces the one below. If it doesn't fit your budget, nothing changes and you keep your free change. Already booked something? Then keep your plan as it is.")}</p>
        <ChangeForm orderId={order.id} levels={levels} dates={dates} />
      </div>
    );
  }
  if (!order.change) return null;
  return (
    <div className="card text-sm">
      <h2 className="font-semibold">{t(order.change.revertedAt ? "You're back on your first plan" : "This is your changed plan")}</h2>
      <p className="mt-1 text-slate-700">{t("You used your free change on {date}.", { date: dateTime(order.change.at, lang) })}</p>
      {canRevert(order) && <>
        <p className="mt-1 text-slate-700">{t("Liked the first one better? You can go back to it once. It shows the prices it had then.")}</p>
        <RevertButton orderId={order.id} />
      </>}
    </div>
  );
}
