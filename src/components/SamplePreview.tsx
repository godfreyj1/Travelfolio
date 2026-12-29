import Link from "next/link";
import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { fmt } from "@/lib/currency";
import { href, type Lang } from "@/lib/i18n";
import { SAMPLE, sampleTrip } from "@/lib/sample";

const NAMES: Record<string, string> = {
  flights: "Flights + bags", lodging: "Lodging (taxes incl.)", intercity: "Between cities", car: "Car hire", transport: "Airport & local transport",
  sightseeing: "Sightseeing & timed tickets", extras: "Extras you included", buffer: "Contingency & FX buffer",
};
const LINKS = [["flights", "Find these flights"], ["lodging", "Find hotels"], ["intercity", "Train times and prices"], ["sightseeing", "Find tickets"]] as const;

/** The example trip in short, above the prices, so visitors see what they would buy. Same numbers as /sample. */
export default async function SamplePreview({ lang }: { lang: Lang }) {
  const t = translator(lang);
  const say = sayer(lang);
  const { options, days } = await sampleTrip();
  const [plan, ...others] = options;
  if (!plan) return null;
  const money = (n: number) => fmt(n, SAMPLE.currency, lang);
  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t("Illustrative example")}</p>
          <h3 className="mt-1 text-lg font-semibold">{t("Lisbon to Tokyo and Kyoto, 10 nights, Premium Economy, 1 adult")}</h3>
        </div>
        <dl className="flex gap-6 text-sm">
          <div><dt className="text-slate-500">{t("Budget")}</dt><dd className="font-mono text-lg font-bold">{money(SAMPLE.budget)}</dd></div>
          <div><dt className="text-slate-500">{t("Planned total")}</dt><dd className="font-mono text-lg font-bold text-brand">{money(plan.total)}</dd></div>
          <div><dt className="text-slate-500">{t("Left over")}</dt><dd className="font-mono text-lg font-bold text-emerald-700">{money(plan.underCapBy)}</dd></div>
        </dl>
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <section>
          <h4 className="font-semibold">{t("Every cost, line by line")}</h4>
          <dl className="mt-2 divide-y divide-slate-100 text-sm">
            {plan.lines.map((l) => <div key={l.category} className="flex justify-between gap-3 py-1.5"><dt>{t(NAMES[l.category])}</dt><dd className="font-mono">{money(l.amount)}</dd></div>)}
          </dl>
        </section>
        <section>
          <h4 className="font-semibold">{t("Two other ways to spend it")}</h4>
          <ul className="mt-2 space-y-2 text-sm">
            {others.map((o) => (
              <li key={o.key} className="flex justify-between gap-3 rounded-lg bg-brand-soft px-3 py-2"><span>{say(o.title)}</span><span className="font-mono font-semibold">{money(o.total)}</span></li>
            ))}
          </ul>
          <h4 className="mt-5 font-semibold">{t("A link for each part, to book in your own name")}</h4>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
            {LINKS.map(([cat, text]) => <li key={cat} className="rounded-full border border-slate-300 px-3 py-1">{t(text)} · <span className="font-mono">{money(plan.lines.find((l) => l.category === cat)?.amount ?? 0)}</span></li>)}
          </ul>
        </section>
      </div>
      <section className="mt-6">
        <h4 className="font-semibold">{t("A plan for each day")}</h4>
        <ol className="mt-2 grid gap-3 text-sm md:grid-cols-3">
          {days.slice(1, 4).map((d) => (
            <li key={d.day} className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase text-brand">{t("Day {n}", { n: d.day })}{d.city ? ` · ${t(d.city)}` : ""}</p>
              <p className="font-semibold">{say(d.title)}</p>
              <p className="mt-1 text-slate-600">{say(d.morning)} {say(d.afternoon)}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-xs text-slate-500">{t("The numbers here are our estimates, to show the format. Your own Blueprint says which prices came live from a supplier and which are estimates.")}</p>
        <Link href={href(lang, "/sample")} className="btn-ghost">{t("Open the full sample")}</Link>
      </div>
    </div>
  );
}
