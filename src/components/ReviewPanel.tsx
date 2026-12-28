"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { EntryNotes, Order, PlanOption } from "@/lib/types";

export default function ReviewPanel({ order }: { order: Order }) {
  const router = useRouter();
  const [options, setOptions] = useState<PlanOption[]>(order.options ?? []);
  const [entry, setEntry] = useState<EntryNotes>(order.entry ?? { passportValidity: "", visa: "", transit: "", touristTax: "" });
  const [notes, setNotes] = useState(order.reviewerNotes ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cap = order.check.budget;

  function editLine(oi: number, li: number, field: "amount" | "detail" | "url", value: string) {
    setOptions((prev) => prev.map((o, i) => {
      if (i !== oi) return o;
      const lines = o.lines.map((l, j) => (j === li ? { ...l, [field]: field === "amount" ? Number(value) : value, edited: true } : l));
      const total = lines.reduce((s, l) => s + l.amount, 0);
      return { ...o, lines, total, underCapBy: cap - total };
    }));
  }

  async function act(action: string) {
    setBusy(action); setMsg(null);
    const r = await fetch(`/api/admin/orders/${order.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, options, entry, reviewerNotes: notes }),
    });
    const j = await r.json();
    setBusy(null);
    if (!r.ok) { setMsg(j.error); return false; }
    if (action === "redraft") { setOptions(j.options ?? []); setEntry(j.entry); }
    setMsg(action === "publish" ? (j.status === "needs_choice" ? "Sent to the customer, who must accept the trade-off before it opens." : j.status === "drafted" ? "Approved. It opens once the confirmation email is sent." : "Published. Send the customer their link.") : "Saved.");
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-6">
      {options.map((o, oi) => (
        <div key={o.key} className="card">
          <div className="flex items-baseline justify-between">
            <h3 className="font-semibold">{o.title}</h3>
            <span className={`font-mono text-sm ${o.underCapBy < 0 ? "text-rose-700" : "text-emerald-700"}`}>total {o.total} · {o.underCapBy >= 0 ? "under" : "OVER"} by {Math.abs(o.underCapBy)}</span>
          </div>
          <div className="mt-3 space-y-3">
            {o.lines.map((l, li) => (
              <div key={l.category} className="grid gap-2 md:grid-cols-[160px_110px_1fr_1fr]">
                <span className="text-sm font-semibold">{l.label}</span>
                <input aria-label={`${l.label} amount`} type="number" className="input" value={l.amount} onChange={(e) => editLine(oi, li, "amount", e.target.value)} />
                <input aria-label={`${l.label} detail`} className="input" value={l.detail ?? ""} onChange={(e) => editLine(oi, li, "detail", e.target.value)} />
                <input aria-label={`${l.label} link`} className="input" placeholder="Booking link" value={l.url ?? ""} onChange={(e) => editLine(oi, li, "url", e.target.value)} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Sources: flight {o.flight.source}{o.hotels[0]?.home ? ", apartments and houses" : ", hotels"} {[...new Set(o.hotels.map((h) => h.source))].join("/")}{o.hops.length ? `, between cities ${o.hops[0].source}` : ""}, transfer {o.transfer.source}</p>
        </div>
      ))}

      <div className="card grid gap-3 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Entry &amp; transit (verify against official sources)</h3>
        {(Object.keys(entry) as Array<keyof EntryNotes>).map((k) => (
          <div key={k}>
            <label className="label" htmlFor={k}>{k}</label>
            <textarea id={k} rows={3} className="input" value={entry[k]} onChange={(e) => setEntry({ ...entry, [k]: e.target.value })} />
          </div>
        ))}
      </div>

      <div className="card">
        <label className="label" htmlFor="rn">Internal notes</label>
        <textarea id="rn" rows={3} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="flex flex-wrap gap-3">
        <button className="btn-ghost" disabled={!!busy} onClick={() => act("redraft")}>{busy === "redraft" ? "Re-running…" : "Re-run engine"}</button>
        <button className="btn-ghost" disabled={!!busy} onClick={() => act("save")}>Save edits</button>
        <button className="btn" disabled={!!busy} onClick={async () => { if (await act("save")) await act("publish"); }}>Save &amp; publish</button>
        <a className="btn-ghost" href={`/blueprint/${order.id}`} target="_blank" rel="noopener noreferrer">Preview</a>
      </div>
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
