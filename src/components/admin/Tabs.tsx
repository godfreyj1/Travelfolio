import Link from "next/link";

/** A row of choices that change the page address. */
export default function Tabs({ label, items }: { label: string; items: Array<{ href: string; name: string; on: boolean }> }) {
  return (
    <nav aria-label={label} className="inline-flex flex-wrap rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
      {items.map((i) => <Link key={i.name} href={i.href} aria-current={i.on ? "true" : undefined} className={`rounded-md px-3 py-1.5 ${i.on ? "bg-brand-mist font-semibold text-brand-dark" : "text-slate-600 hover:text-brand"}`}>{i.name}</Link>)}
    </nav>
  );
}
