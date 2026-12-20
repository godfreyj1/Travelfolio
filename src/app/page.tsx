import Link from "next/link";
import { Suspense } from "react";
import BudgetCheckForm from "@/components/BudgetCheckForm";

const steps = [
  ["Set your rules", "Pick anywhere in the world, your trip length, your cabin class (economy, premium economy, business or first) and the most you want to spend."],
  ["We solve the trade-offs", "Our engine pairs real routes, stays, ground transport and sights to stay under your cap, and shows two smart alternatives, like keeping business class by switching to a boutique 3-star near rail."],
  ["Book directly in minutes", "Every verified Blueprint arrives within 24 hours with line-by-line costs and direct links to book under your own name, with zero hidden markups."],
];

const tiers = [
  { name: "Free Budget Check", eur: "€0", zar: "R0", what: "Feasibility verdict for destination, days, cabin class and cap, plus a rough category split.", how: "Instant estimate" },
  { name: "Trip Blueprint", eur: "€29 / €49", zar: "R490 / R850", what: "Verified flights in your cabin, lodging, transfers, day-by-day sightseeing, 2 trade-off options and direct booking links. Up to 7 days / 8+ days.", how: "AI draft + human check within 24 hours", featured: true },
  { name: "Assisted Booking", eur: "€79", zar: "R1,350", what: "Everything in the Blueprint, plus a guided booking session using your own card, in your name.", how: "Human travel researcher" },
];

export default function Home() {
  return (
    <>
      <section className="bg-gradient-to-b from-sand to-[#fbfaf7]">
        <div className="mx-auto max-w-6xl px-5 pt-14 pb-10">
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Give us your destination, cabin class, days and hard budget. <span className="text-sea">We build the whole trip to fit.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            Stop bouncing between flight tabs, hotel filters, train maps and ticket sites only to blow past your limit. Tell us what you can spend. We source the flights, stays, transfers and sightseeing inside one realistic number.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#check" className="btn">Check if my budget works (free)</a>
            <Link href="/sample" className="btn-ghost">See a sample budget breakdown</Link>
          </div>
        </div>
      </section>

      <section id="check" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-10">
        <h2 className="mb-5 text-2xl font-bold">Free budget check</h2>
        <Suspense fallback={<div className="card h-96 animate-pulse bg-mist" />}>
          <BudgetCheckForm />
        </Suspense>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map(([t, d], i) => (
            <div key={t} className="card">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sea text-sm font-bold text-white">{i + 1}</div>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 rounded-xl bg-mist px-5 py-4 text-sm text-slate-700">
          <strong>Counted inside your budget:</strong> baggage rules, airport transfers, realistic layover buffers and local transit. Full planning-fee refund if your numbers cannot work.
        </p>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-10">
        <h2 className="mb-5 text-2xl font-bold">Pricing</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.name} className={`card ${t.featured ? "border-sea ring-2 ring-sea/20" : ""}`}>
              <h3 className="font-semibold">{t.name}</h3>
              <p className="mt-2 text-2xl font-bold text-sea">{t.eur}</p>
              <p className="text-sm text-slate-500">{t.zar}</p>
              <p className="mt-3 text-sm text-slate-700">{t.what}</p>
              <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">{t.how}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          We refund the planning fee in full if we cannot build a realistic itinerary inside your stated budget and cabin class, or if you decline the closest trade-off option. Prices in a Blueprint are verified at the time shown and can change before you book.
        </p>
      </section>
    </>
  );
}
