import { translator } from "@/i18n";
import { fmt } from "@/lib/currency";
import { compromisesOf } from "@/lib/deliver";
import type { Lang } from "@/lib/i18n";
import { CABIN_LABEL } from "@/lib/solver";
import { homeLevel } from "@/lib/stay";
import type { Order } from "@/lib/types";
import { ChoiceButtons } from "./DeliveryForms";
import MaskedPreview from "./MaskedPreview";

/** The closest plan needs a trade-off: the customer accepts or declines it before any name or link is shown. */
export default function TradeoffChoice({ order, lang }: { order: Order; lang: Lang }) {
  const t = translator(lang);
  const plan = order.options!.slice(0, 1);
  const money = (n: number) => fmt(n, order.check.currency, lang);
  return (
    <div className="space-y-6">
      <div className="card border-amber-300 bg-amber-50 text-sm text-amber-950">
        <h2 className="text-lg font-semibold">{t("Your choice: the closest plan needs a trade-off")}</h2>
        <p className="mt-2">{t("We couldn't meet everything you asked for. This is what's different in the closest plan:")}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 font-semibold">
          {compromisesOf(order.check, plan[0]).map((c, i) => (
            <li key={i}>
              {c.kind === "budget" ? t("The total is {amount} over your cap.", { amount: money(c.over) })
                : c.kind === "hotel" ? t("Hotels are {offered}-star, not {asked}-star.", { offered: c.offered, asked: c.asked })
                  : c.kind === "home" ? t("The apartment or house is at {offered}, not {asked}.", { offered: t(homeLevel(c.offered)), asked: t(homeLevel(c.asked)) })
                  : c.way === "out" ? t("The outbound flight is in {offered}, not {asked}.", { offered: t(CABIN_LABEL[c.offered]), asked: t(CABIN_LABEL[c.asked]) })
                    : t("The flight home is in {offered}, not {asked}.", { offered: t(CABIN_LABEL[c.offered]), asked: t(CABIN_LABEL[c.asked]) })}
            </li>
          ))}
        </ul>
        <p className="mt-3">{t("If you decline, we refund the planning fee in full. If you accept, the full Blueprint opens with airlines, stays and booking links, and we no longer give a refund because of these differences.")}</p>
        <p className="mt-2">{order.tier === "assisted" ? t("Your 14-day right to cancel works as you agreed at checkout. Your legal rights if the Blueprint is faulty stay the same.") : t("As you agreed at checkout, your 14-day right to cancel ends once the Blueprint has been delivered. Your legal rights if it is faulty stay the same.")}</p>
        <div className="mt-4"><ChoiceButtons key={order.tradeoff!.offeredAt} orderId={order.id} offeredAt={order.tradeoff!.offeredAt} /></div>
      </div>
      <MaskedPreview lang={lang} check={order.check} options={plan} note={t("Airlines, flight numbers and exact times, names of stays, the day-by-day plan and every booking link open when you accept. Times shown are approximate.")} />
    </div>
  );
}
