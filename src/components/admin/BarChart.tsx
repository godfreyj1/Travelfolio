"use client";

import { useState } from "react";

export interface Bar { label: string; value: number; shown: string; detail?: string }

const W = 560, H = 200, LEFT = 52, BOTTOM = 24, TOP = 12;

function niceMax(v: number) {
  const unit = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 4, 5, 10].find((m) => m * unit >= v) ?? 10) * unit;
}
const tick = (n: number) => (n >= 10_000 ? `${+(n / 1000).toFixed(1)}K` : n.toLocaleString("en-ZA"));

/** Columns over time for one measure. Hover or tab through the columns for exact figures; the table below lists them all. */
export default function BarChart({ title, bars, empty }: { title: string; bars: Bar[]; empty: string }) {
  const [on, setOn] = useState<number | null>(null);
  const peak = Math.max(0, ...bars.map((b) => b.value));
  if (!peak) return <figure className="card"><figcaption className="font-semibold">{title}</figcaption><p className="mt-4 text-sm text-slate-500">{empty}</p></figure>;
  const max = Math.max(4, niceMax(peak));
  const slot = (W - LEFT) / bars.length;
  const width = Math.min(24, Math.max(2, slot - 2));
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / max);
  const every = Math.ceil(bars.length / 6);
  return (
    <figure className="card">
      <figcaption className="font-semibold">{title}</figcaption>
      <p className="mt-1 h-5 text-sm text-slate-600" aria-live="polite">{on === null ? "" : <><b className="text-ink">{bars[on].shown}</b> · {bars[on].label}{bars[on].detail ? ` · ${bars[on].detail}` : ""}</>}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="group" aria-label={title} onPointerLeave={() => setOn(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={LEFT} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="#e2e8f0" />
            <text x={LEFT - 8} y={y(max * f) + 4} textAnchor="end" className="fill-slate-500 text-[11px] tabular-nums">{tick(max * f)}</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const x = LEFT + slot * i + (slot - width) / 2;
          const top = y(b.value);
          const h = H - BOTTOM - top;
          const r = Math.min(4, width / 2, h);
          return (
            <g key={b.label} tabIndex={0} role="img" aria-label={`${b.label}: ${b.shown}`} className="outline-none" onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>
              <rect x={LEFT + slot * i} y={TOP} width={slot} height={H - TOP - BOTTOM} fill={on === i ? "#eff6ff" : "transparent"} />
              {b.value > 0 && <path d={`M${x},${H - BOTTOM}v${-(h - r)}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${h - r}z`} fill={on === i ? "#1e3a8a" : "#1d4ed8"} />}
              {(bars.length - 1 - i) % every === 0 && <text x={LEFT + slot * i + slot / 2} y={H - 6} textAnchor={i === bars.length - 1 ? "end" : "middle"} dx={i === bars.length - 1 ? slot / 2 : 0} className="fill-slate-500 text-[11px]">{b.label.split(" to ")[0]}</text>}
            </g>
          );
        })}
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-slate-600">Show as a table</summary>
        <table className="mt-2 w-full"><tbody>{bars.filter((b) => b.value > 0).map((b) => <tr key={b.label} className="border-t border-slate-100"><td className="py-1">{b.label}</td><td className="py-1 text-slate-600">{b.detail}</td><td className="py-1 text-right tabular-nums">{b.shown}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
