"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HOLIDAY_TYPES, REASONS } from "@/lib/labels";
import type { BudgetCheckInput, BudgetCheckResult, Cabin, Currency, HolidayType, TravelReason } from "@/lib/types";

const CABINS: Array<[Cabin, string]> = [
  ["economy", "Economy"], ["premium_economy", "Premium Economy"], ["business", "Business"], ["first", "First"],
];
const ORIGINS = [["LIS", "Lisbon"], ["OPO", "Porto"], ["JNB", "Johannesburg"], ["CPT", "Cape Town"]];
const DESTS = [["TYO", "Tokyo"], ["BKK", "Bangkok"], ["HKT", "Phuket"], ["MRU", "Mauritius"], ["ZNZ", "Zanzibar"], ["LON", "London"], ["PAR", "Paris"], ["ROM", "Rome"], ["BCN", "Barcelona"], ["AMS", "Amsterdam"], ["IST", "Istanbul"], ["DXB", "Dubai"], ["SIN", "Singapore"], ["NYC", "New York"], ["SAO", "São Paulo"], ["RIO", "Rio de Janeiro"], ["LIS", "Lisbon"], ["CPT", "Cape Town"]];

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

const fmt = (n: number, c: Currency) =>
  new Intl.NumberFormat(c === "EUR" ? "en-IE" : "en-ZA", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

const VERDICT = {
  feasible: { label: "Your budget works", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  tight: { label: "Tight, but it fits", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  unrealistic: { label: "Not at this cabin & budget", cls: "bg-rose-50 text-rose-800 border-rose-200" },
};

export default function BudgetCheckForm() {
  const router = useRouter();
  const [f, setF] = useState<BudgetCheckInput>({
    origin: "LIS", destination: "TYO", departDate: inDays(60), days: 8, flexDays: 0,
    cabin: "premium_economy", adults: 1, childAges: [], rooms: 1, budget: 3200, currency: "EUR",
    hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday",
  });
  const [split, setSplit] = useState(false);
  const [kids, setKids] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<BudgetCheckResult | null>(null);

  const toggleType = (t: HolidayType) =>
    setF((p) => ({ ...p, holidayTypes: p.holidayTypes.includes(t) ? p.holidayTypes.filter((x) => x !== t) : [...p.holidayTypes, t] }));
  const set = <K extends keyof BudgetCheckInput>(k: K, v: BudgetCheckInput[K]) => setF((p) => ({ ...p, [k]: v }));

  function onOrigin(code: string) {
    const zar = code === "JNB" || code === "CPT";
    setF((p) => ({ ...p, origin: code, currency: zar ? "ZAR" : "EUR", budget: zar && p.currency === "EUR" ? p.budget * 20 : !zar && p.currency === "ZAR" ? Math.round(p.budget / 20) : p.budget }));
  }

  async function check(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null); setRes(null);
    try {
      const r = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(split ? f : { ...f, returnCabin: undefined }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
    } catch (e) {
      setErr((e as Error).message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function startBlueprint() {
    setBusy(true);
    const r = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ check: split ? f : { ...f, returnCabin: undefined } }) });
    const j = await r.json();
    if (r.ok) router.push(`/order/${j.id}`);
    else { setErr(j.error); setBusy(false); }
  }

  const total = res ? Object.values(res.split).reduce((a, b) => a + b, 0) : 0;
  const fee = f.currency === "EUR" ? (f.days <= 7 ? 29 : 49) : (f.days <= 7 ? 490 : 850);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form onSubmit={check} className="card grid gap-4 sm:grid-cols-2 lg:col-span-3">
        <div>
          <label className="label" htmlFor="origin">From</label>
          <select id="origin" className="input" value={f.origin} onChange={(e) => onOrigin(e.target.value)}>
            {ORIGINS.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="dest">To</label>
          <select id="dest" className="input" value={f.destination} onChange={(e) => set("destination", e.target.value)}>
            {DESTS.filter(([c]) => c !== f.origin).map(([c, n]) => <option key={c + n} value={c}>{n}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="date">Departure date</label>
          <input id="date" type="date" className="input" min={inDays(3)} value={f.departDate} onChange={(e) => set("departDate", e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="days">Trip length (days)</label>
          <input id="days" type="number" min={2} max={60} className="input" value={f.days} onChange={(e) => set("days", Number(e.target.value))} required />
        </div>
        <div>
          <label className="label" htmlFor="cabin">{split ? "Outbound cabin" : "Cabin class"}</label>
          <select id="cabin" className="input" value={f.cabin} onChange={(e) => set("cabin", e.target.value as Cabin)}>
            {CABINS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
          <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={split} onChange={(e) => { setSplit(e.target.checked); if (e.target.checked && !f.returnCabin) set("returnCabin", f.cabin); }} /> Different cabin on the way back
          </label>
        </div>
        {split ? (
          <div>
            <label className="label" htmlFor="rcabin">Return cabin</label>
            <select id="rcabin" className="input" value={f.returnCabin ?? f.cabin} onChange={(e) => set("returnCabin", e.target.value as Cabin)}>
              {CABINS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="flex">Date flexibility</label>
            <select id="flex" className="input" value={f.flexDays} onChange={(e) => set("flexDays", Number(e.target.value))}>
              <option value={0}>Exact dates</option><option value={1}>± 1 day</option><option value={3}>± 3 days</option>
            </select>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 sm:col-span-2">
          <div>
            <label className="label" htmlFor="adults">Adults</label>
            <input id="adults" type="number" min={1} max={9} className="input" value={f.adults} onChange={(e) => set("adults", Number(e.target.value))} />
          </div>
          <div>
            <label className="label" htmlFor="kids">Child ages</label>
            <input id="kids" placeholder="e.g. 4, 9" className="input" value={kids}
              onChange={(e) => { setKids(e.target.value); set("childAges", e.target.value.split(",").map((s) => s.trim()).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 17)); }} />
          </div>
          <div>
            <label className="label" htmlFor="rooms">Rooms</label>
            <input id="rooms" type="number" min={1} max={5} className="input" value={f.rooms} onChange={(e) => set("rooms", Number(e.target.value))} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="stars">Hotel level</label>
          <select id="stars" className="input" value={f.hotelStars} onChange={(e) => set("hotelStars", Number(e.target.value))}>
            <option value={2}>2-star (budget)</option><option value={3}>3-star</option><option value={4}>4-star</option><option value={5}>5-star</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="reason">Reason for travelling</label>
          <select id="reason" className="input" value={f.reason} onChange={(e) => set("reason", e.target.value as TravelReason)}>
            {REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="label">Flights</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="routing" checked={f.routing === "direct"} onChange={() => set("routing", "direct")} />Direct flights only</label>
            <label className="flex items-center gap-2"><input type="radio" name="routing" checked={f.routing === "flexible"} onChange={() => set("routing", "flexible")} />Flexible routing (connections of 90 minutes or more)</label>
          </div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="label">Type of holiday (pick any)</legend>
          <div className="flex flex-wrap gap-2">
            {HOLIDAY_TYPES.map(([k, l]) => (
              <button type="button" key={k} aria-pressed={f.holidayTypes.includes(k)} onClick={() => toggleType(k)}
                className={`rounded-full border px-3 py-1 text-sm ${f.holidayTypes.includes(k) ? "border-sea bg-sea text-white" : "border-slate-300 bg-white text-slate-700 hover:border-sea"}`}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="budget">Hard budget ceiling (flights, stay, transfers, sights)</label>
          <div className="flex gap-2">
            <select aria-label="Currency" className="input w-28" value={f.currency} onChange={(e) => set("currency", e.target.value as Currency)}>
              <option value="EUR">EUR €</option><option value="ZAR">ZAR R</option>
            </select>
            <input id="budget" type="number" min={1} className="input" value={f.budget} onChange={(e) => set("budget", Number(e.target.value))} required />
          </div>
          <p className="mt-1 text-xs text-slate-500">Meals and shopping sit outside the cap.</p>
        </div>
        <div className="sm:col-span-2">
          <button className="btn w-full" disabled={busy}>{busy ? "Checking…" : "Check if my budget works (free)"}</button>
          {err && <p className="mt-2 text-sm text-rose-700">{err}</p>}
        </div>
      </form>

      <div className="lg:col-span-2" aria-live="polite">
        {!res ? (
          <div className="card bg-sand/60 text-sm text-slate-600">
            <p className="font-semibold text-ink">What you get in under 15 seconds</p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>A verdict: feasible, tight or unrealistic</li>
              <li>A rough split across flights, lodging, transport and sights</li>
              <li>The lowest realistic total for this trip</li>
            </ul>
          </div>
        ) : (
          <div className="card">
            <div className={`rounded-lg border px-3 py-2 text-sm font-semibold ${VERDICT[res.verdict].cls}`}>{VERDICT[res.verdict].label}</div>
            <p className="mt-3 text-sm text-slate-700">{res.message}</p>
            {res.cheapestPossible > 0 && <dl className="mt-4 space-y-2 text-sm">
              {([["Flights", res.split.flights], ["Lodging", res.split.lodging], ["Transport", res.split.transport], ["Sightseeing", res.split.sightseeing], ["FX & fee buffer", res.split.buffer]] as const).map(([k, v]) => (
                <div key={k}>
                  <div className="flex justify-between"><dt>{k}</dt><dd className="font-mono">{fmt(v, res.currency)}</dd></div>
                  <div className="h-1.5 rounded bg-mist"><div className="h-1.5 rounded bg-sea" style={{ width: `${total ? (v / total) * 100 : 0}%` }} /></div>
                </div>
              ))}
              <div className="flex justify-between border-t pt-2 font-semibold"><dt>Estimated total</dt><dd className="font-mono">{fmt(total, res.currency)}</dd></div>
              <div className="flex justify-between text-slate-500"><dt>Lowest possible version</dt><dd className="font-mono">{fmt(res.cheapestPossible, res.currency)}</dd></div>
            </dl>}
            <p className="mt-3 text-xs text-slate-500">Estimate only. Next, preview your Blueprint free before you decide to buy it ({fmt(fee, f.currency)}).</p>
            {res.cheapestPossible > 0 && (res.verdict !== "unrealistic" || res.cheapestPossible <= f.budget) ? (
              <button onClick={startBlueprint} className="btn mt-4 w-full" disabled={busy}>See my Blueprint preview (free)</button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
