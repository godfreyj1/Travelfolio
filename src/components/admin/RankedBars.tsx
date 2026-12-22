/** One horizontal bar per row on a shared scale, with the count at the end. */
export default function RankedBars({ title, rows, empty, note }: { title: string; rows: Array<{ name: string; value: number; extra?: string }>; empty: string; note?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <section className="card">
      <h2 className="font-semibold">{title}</h2>
      {max === 0 ? <p className="mt-4 text-sm text-slate-500">{empty}</p> : (
        <ul className="mt-4 space-y-3 text-sm">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex justify-between gap-3"><span>{r.name}{r.extra && <span className="text-slate-500"> · {r.extra}</span>}</span><span className="font-semibold tabular-nums">{r.value.toLocaleString("en-ZA")}</span></div>
              <div className="mt-1 h-2">{r.value > 0 && <div className="h-2 min-w-1 rounded-r bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />}</div>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-4 text-xs text-slate-500">{note}</p>}
    </section>
  );
}
