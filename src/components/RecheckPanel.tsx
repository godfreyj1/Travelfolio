import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { fmt } from "@/lib/currency";
import { dateTime } from "@/lib/dates";
import type { Lang } from "@/lib/i18n";
import { recheckUntil } from "@/lib/recheck";
import type { Order } from "@/lib/types";
import { RecheckButton } from "./DeliveryForms";

/** Offers the free price recheck, or shows what it found next to the prices in the Blueprint. */
export default function RecheckPanel({ order, lang }: { order: Order; lang: Lang }) {
  const t = translator(lang);
  const say = sayer(lang);
  const until = recheckUntil(order);
  const r = order.recheck;
  if (!r && !until) return null;
  const money = (n: number) => fmt(n, order.check.currency, lang);
  if (!r) return (
    <div className="card text-sm">
      <h2 className="font-semibold">{t("One free price recheck")}</h2>
      <p className="mt-1 text-slate-700">{t("Not booked yet? Until {date}, we can ask our suppliers once for today's prices of the same flights and hotels. Prices we estimated ourselves aren't rechecked.", { date: dateTime(until!, lang) })}</p>
      <RecheckButton orderId={order.id} />
    </div>
  );
  return (
    <div className="card text-sm">
      <h2 className="font-semibold">{t("Prices rechecked on {date}", { date: dateTime(r.at, lang) })}</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        {r.plans.map((p) => (
          <div key={p.key}>
            <h3 className="font-semibold">{say(p.title)}</h3>
            <ul className="mt-1 space-y-1">
              {p.parts.map((x) => (
                <li key={x.category}>
                  {x.category === "flights" ? t("Flights + bags") : t("Lodging (taxes incl.)")}:{" "}
                  {x.now === null ? <b>{t("no longer offered by our supplier (was {was})", { was: money(x.was) })}</b> : x.now === x.was ? t("{now}, unchanged", { now: money(x.now) }) : <><b>{money(x.now)}</b> {t("(was {was})", { was: money(x.was) })}</>}
                  {x.test && <span className="text-amber-800"> · {t("test price, not bookable")}</span>}
                </li>
              ))}
            </ul>
            {p.total !== null && <p className="mt-2 border-t pt-2"><b>{t("New total: {amount}", { amount: money(p.total) })}</b> ({t(p.total <= order.check.budget ? "{amount} under your cap" : "{amount} over your cap", { amount: money(Math.abs(order.check.budget - p.total)) })})</p>}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-600">{t("Your Blueprint below still shows the prices from the day it was delivered. Other parts weren't rechecked. Prices can change until you book, so confirm each one on its booking link.")}</p>
    </div>
  );
}
