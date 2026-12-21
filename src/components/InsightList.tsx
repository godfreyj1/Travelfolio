import type { Insight } from "@/lib/types";

const ICON: Record<Insight["kind"], string> = { season: "☀", dates: "📅", money: "💳", watch: "⚠", disruption: "🛟" };

export default function InsightList({ insights, title }: { insights: Insight[]; title: string }) {
  if (!insights.length) return null;
  return (
    <section className="card">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {insights.map((i) => (
          <li key={i.title} className="rounded-xl bg-brand-soft px-4 py-3 text-sm">
            <p className="font-semibold"><span aria-hidden="true">{ICON[i.kind]} </span>{i.title}</p>
            <p className="mt-1 text-slate-700">{i.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
