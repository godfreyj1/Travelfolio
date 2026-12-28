import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import BudgetCheckForm from "@/components/BudgetCheckForm";
import JsonLd from "@/components/JsonLd";
import { translator } from "@/i18n";
import { countryTrips } from "@/lib/country-trips";
import { CURRENCIES, DEFAULT_FEES, fmtExact } from "@/lib/currency";
import { asLang, href, type Lang } from "@/lib/i18n";
import { pageMeta, schemaPrices, serviceSchema, siteSchema } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import type { Currency } from "@/lib/types";

const about = "Travelfolio plans a whole trip, with flights, stays, transport and sightseeing, inside a budget you set. You book and pay each supplier directly.";

export async function generateMetadata(props: PageProps<"/[lang]">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  return pageMeta("/", {
    title: t("Trip planner that fits your whole budget · Travelfolio"),
    description: t("Tell us where, how long, your cabin class and the most you can spend. We plan flights, stays, transport and sights to fit. Start with a free budget check."),
  }, lang);
}

const steps = [
  ["Set your rules", "Pick one place, your own multi-city route or a whole country. Choose return, open-jaw or multi-city flights, your cabin class, a hotel or a whole apartment or house, and the most you want to spend."],
  ["We solve the trade-offs", "Our engine pairs real routes, stays in every city, trains or flights between them, ground transport and sights to stay under your cap, and shows two smart alternatives, like keeping business class by switching to a boutique 3-star near rail."],
  ["Book directly in minutes", "Your Blueprint is built and checked automatically in about a minute, with line-by-line costs and direct links to book under your own name, with zero hidden markups."],
];

const blueprintPrice = (fees: typeof DEFAULT_FEES, c: Currency, lang: Lang) => `${fmtExact(fees[c].short, c, lang)} / ${fmtExact(fees[c].long, c, lang)}`;

/** The large price: reais on the Brazilian page, euros on the others. The rest follow in small print. */
const mainCurrency = (lang: Lang): Currency => (lang === "br" ? "BRL" : "EUR");
const prices = (lang: Lang, show: (c: Currency) => string) => ({ main: show(mainCurrency(lang)), others: CURRENCIES.filter((c) => c !== mainCurrency(lang)).map(show).join(" · ") });

const tiersFor = (fees: typeof DEFAULT_FEES, lang: Lang, sellAssisted: boolean) => {
  const t = translator(lang);
  return [
  { name: t("Free Budget Check"), ...prices(lang, (c) => fmtExact(0, c, lang)), what: t("Feasibility verdict for your city, route or country, days, cabin class and cap, plus a category split, season and cheaper-date tips."), how: t("Instant estimate"), featured: false },
  { name: t("Trip Blueprint"), ...prices(lang, (c) => blueprintPrice(fees, c, lang)), what: `${t("Flights in your cabin, a stay in each city, travel between cities, transfers, day-by-day plan, 2 trade-off options, money and disruption notes, and direct booking links.")} ${lang === "br" ? t("{short} for trips of up to 7 days. {long} for trips of 8 days or more.", { short: fmtExact(fees.BRL.short, "BRL", lang), long: fmtExact(fees.BRL.long, "BRL", lang) }) : t("Up to 7 days / 8+ days.")}`, how: t("Built and checked automatically in about a minute"), featured: true },
  ...(sellAssisted ? [{ name: t("Assisted Booking"), ...prices(lang, (c) => fmtExact(fees[c].assisted, c, lang)), what: t("Everything in the Blueprint, plus a phone call to guide you through booking, using your own card, in your name."), how: t("Booking assistant by phone"), featured: false }] : []),
  ];
};

export default async function Home(props: PageProps<"/[lang]">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  return (
    <>
      <JsonLd data={siteSchema(t(about), lang)} />
      <section className="bg-gradient-to-b from-brand-soft to-[#f8fafc]">
        <div className="mx-auto max-w-6xl px-5 pt-14 pb-10">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            {t("One city, several cities or a whole country. Give us your cabin class, days and hard budget.")} <span className="text-brand">{t("We build the whole trip to fit.")}</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            {t("Stop bouncing between flight tabs, hotel filters, train maps and ticket sites only to blow past your limit. Tell us what you can spend. We source the flights, stays, transfers and sightseeing inside one realistic number.")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#check" className="btn">{t("Check if my budget works (free)")}</a>
            <Link href={href(lang, "/sample")} className="btn-ghost">{t("See a sample budget breakdown")}</Link>
          </div>
        </div>
      </section>

      <section id="check" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-10">
        <h2 className="mb-5 text-2xl font-bold">{t("Free budget check")}</h2>
        <Suspense fallback={<div className="card h-96 animate-pulse bg-brand-mist" />}>
          <BudgetCheckForm countries={countryTrips(lang)} />
        </Suspense>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map(([title, text], i) => (
            <div key={title} className="card">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</div>
              <h3 className="mt-3 font-semibold">{t(title)}</h3>
              <p className="mt-2 text-sm text-slate-600">{t(text)}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 rounded-xl bg-brand-mist px-5 py-4 text-sm text-slate-700">
          <strong>{t("Counted inside your budget:")}</strong> {t("baggage rules, airport transfers, trains and short flights between cities, connections of at least 90 minutes and local transit. Optionally insurance, meals and seat selection too. Full planning-fee refund if your numbers cannot work.")}
        </p>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-10">
        <h2 className="mb-5 text-2xl font-bold">{t("Pricing")}</h2>
        <Suspense fallback={<PriceCards fees={DEFAULT_FEES} lang={lang} sellAssisted={false} />}>
          <CurrentPrices lang={lang} />
        </Suspense>
        <p className="mt-4 text-xs text-slate-500">
          {t("We refund the planning fee in full if we cannot build a realistic itinerary inside your stated budget and cabin class, or if you decline the closest trade-off option. Prices in a Blueprint are verified at the time shown and can change before you book.")}
        </p>
      </section>
    </>
  );
}

function PriceCards({ fees, lang, sellAssisted }: { fees: typeof DEFAULT_FEES; lang: Lang; sellAssisted: boolean }) {
  return (
    <div className={`grid gap-5 ${sellAssisted ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      {tiersFor(fees, lang, sellAssisted).map((t) => (
        <div key={t.name} className={`card ${t.featured ? "border-brand ring-2 ring-brand/20" : ""}`}>
          <h3 className="font-semibold">{t.name}</h3>
          <p className="mt-2 text-2xl font-bold text-brand">{t.main}</p>
          <p className="text-sm text-slate-500">{t.others}</p>
          <p className="mt-3 text-sm text-slate-700">{t.what}</p>
          <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">{t.how}</p>
        </div>
      ))}
    </div>
  );
}

/** Prices can be changed on /admin/settings, so read them per request. */
async function CurrentPrices({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang);
  const { fees, sellAssisted } = await getSettings();
  const p = schemaPrices(fees);
  const [free, blueprint, assisted] = tiersFor(fees, lang, sellAssisted);
  return (
    <>
      <PriceCards fees={fees} lang={lang} sellAssisted={sellAssisted} />
      <JsonLd
        data={serviceSchema([
          { name: free.name, description: free.what, prices: p.free },
          { name: `${blueprint.name}, ${t("up to 7 days")}`, description: blueprint.what, prices: p.short },
          { name: `${blueprint.name}, ${t("8+ days")}`, description: blueprint.what, prices: p.long },
          ...(assisted ? [{ name: assisted.name, description: assisted.what, prices: p.assisted }] : []),
        ], t(about), lang)}
      />
    </>
  );
}
