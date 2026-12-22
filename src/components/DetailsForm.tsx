"use client";

import { useState } from "react";
import type { BillingDetails, BlueprintDetails, Currency } from "@/lib/types";

const fmt = (n: number, c: Currency) =>
  new Intl.NumberFormat(c === "EUR" ? "en-IE" : "en-ZA", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

/** The chosen plan must stand out at a glance: visible button, blue edge and tint. */
const planCard = (chosen: boolean) => `card cursor-pointer !p-4 ${chosen ? "!border-brand !bg-brand-soft ring-2 ring-brand/40" : "hover:!border-brand"}`;

export default function DetailsForm({ orderId, currency, blueprintFee, assistedFee, direct, countries, callTimes }: { orderId: string; currency: Currency; blueprintFee: number; assistedFee: number; direct: boolean; countries: Array<{ code: string; name: string }>; callTimes: Record<string, string> }) {
  const [d, setD] = useState<BlueprintDetails>({
    email: "", name: "", nationality: "", bags: 1, fareFlex: "nonrefundable", maxStops: direct ? 0 : 2, minLayoverHours: 1.5,
    neighbourhood: "rail", ground: ["public"], priority: "cabin", notes: "", country: "",
  });
  const [tier, setTier] = useState<"blueprint" | "assisted">("blueprint");
  const [agree, setAgree] = useState(false);
  const [startNow, setStartNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [demoOffer, setDemoOffer] = useState(false);
  const set = <K extends keyof BlueprintDetails>(k: K, v: BlueprintDetails[K]) => setD((p) => ({ ...p, [k]: v }));
  const setBilling = (k: keyof BillingDetails, v: string) => setD((p) => ({ ...p, billing: { ...p.billing, [k]: v } }));
  // "I'll arrange it myself" excludes the other transport choices.
  const toggleGround = (g: BlueprintDetails["ground"][number]) => {
    if (g === "self") return set("ground", d.ground.includes("self") ? ["public"] : ["self"]);
    const rest = d.ground.filter((x) => x !== "self");
    set("ground", rest.includes(g) ? rest.filter((x) => x !== g) : [...rest, g]);
  };

  async function checkout(demo: boolean) {
    setBusy(true); setErr(null); setDemoOffer(false);
    const r = await fetch(`/api/orders/${orderId}/checkout`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier, demo, agree, startNow, details: { ...d, phone: tier === "assisted" ? d.phone : undefined, secondNationality: d.secondNationality || undefined } }),
    });
    const j = await r.json();
    if (!r.ok) { setErr(j.error); setDemoOffer(Boolean(j.demoAvailable)); setBusy(false); return; }
    window.location.href = j.url;
  }

  function pay(e: React.FormEvent) {
    e.preventDefault();
    checkout(false);
  }

  return (
    <form onSubmit={pay} className="card grid gap-4 sm:grid-cols-2">
      <div><label className="label" htmlFor="name">Full name</label><input id="name" className="input" required value={d.name} onChange={(e) => set("name", e.target.value)} /></div>
      <div><label className="label" htmlFor="email">Email (for your proof of payment)</label><input id="email" type="email" className="input" required value={d.email} onChange={(e) => set("email", e.target.value)} /></div>
      <div><label className="label" htmlFor="nat">Passport nationality</label><input id="nat" className="input" required placeholder="e.g. South Africa" value={d.nationality} onChange={(e) => set("nationality", e.target.value)} /></div>
      <div><label className="label" htmlFor="nat2">Second passport (optional)</label><input id="nat2" className="input" value={d.secondNationality ?? ""} onChange={(e) => set("secondNationality", e.target.value)} /></div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="country">Country you live in</label>
        <select id="country" className="input" required value={d.country} onChange={(e) => set("country", e.target.value)}>
          <option value="">Choose a country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-500">We use this, your billing address, your card&apos;s country and your internet address to work out VAT. The price stays the same. If you&apos;re buying for a business, choose the country it&apos;s based in.</p>
      </div>
      <div>
        <label className="label" htmlFor="bags">Checked bags per person</label>
        <select id="bags" className="input" value={d.bags} onChange={(e) => set("bags", Number(e.target.value) as 0 | 1 | 2)}>
          <option value={0}>Carry-on only</option><option value={1}>1 checked bag</option><option value={2}>2 checked bags</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="flex">Fare flexibility</label>
        <select id="flex" className="input" value={d.fareFlex} onChange={(e) => set("fareFlex", e.target.value as BlueprintDetails["fareFlex"])}>
          <option value="nonrefundable">Non-refundable is fine</option><option value="changeable">Must be changeable</option>
        </select>
      </div>
      {!direct && <div>
        <label className="label" htmlFor="stops">Max stops</label>
        <select id="stops" className="input" value={d.maxStops} onChange={(e) => set("maxStops", Number(e.target.value) as 0 | 1 | 2)}>
          <option value={1}>Up to 1 stop</option><option value={2}>Up to 2 stops</option>
        </select>
      </div>}
      {!direct && <div>
        <label className="label" htmlFor="lay">Shortest connection</label>
        <select id="lay" className="input" value={d.minLayoverHours} onChange={(e) => set("minLayoverHours", Number(e.target.value))}>
          <option value={1.5}>90 minutes (minimum)</option><option value={2}>2 hours</option><option value={3}>3 hours or more</option>
        </select>
      </div>}
      <div>
        <label className="label" htmlFor="hood">Where to stay</label>
        <select id="hood" className="input" value={d.neighbourhood} onChange={(e) => set("neighbourhood", e.target.value as BlueprintDetails["neighbourhood"])}>
          <option value="central">Central, walkable</option><option value="rail">Near rail/metro</option><option value="any">Anywhere cheapest</option>
        </select>
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="label">Getting around</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {([["public", "Public rail/metro OK"], ["private_transfer", "Private airport transfer"], ["rental_car", "Rental car"], ["step_free", "Step-free access needed"], ["self", "I'll arrange it myself, as needed"]] as const).map(([g, l]) => (
            <label key={g} className="flex items-center gap-2"><input type="checkbox" checked={d.ground.includes(g)} onChange={() => toggleGround(g)} />{l}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className="label">When the budget is tight, protect…</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {([["cabin", "My cabin class"], ["hotel", "My hotel standard"], ["sightseeing", "My sightseeing"]] as const).map(([p, l]) => (
            <label key={p} className="flex items-center gap-2"><input type="radio" name="priority" checked={d.priority === p} onChange={() => set("priority", p)} />{l}</label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2"><label className="label" htmlFor="notes">Anything else? (optional)</label><textarea id="notes" className="input" rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} /><p className="mt-1 text-xs text-slate-500">Please don&apos;t write health details, passport numbers or card details here.</p></div>

      <details className="rounded-lg border border-slate-200 p-4 text-sm sm:col-span-2">
        <summary className="cursor-pointer font-semibold text-brand">Add a company name or tax number to the invoice (optional)</summary>
        <p className="mt-2 text-xs text-slate-600">Add these now if you need them: an invoice often can&apos;t be changed once it&apos;s issued.</p>
        <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={d.business ?? false} onChange={(e) => set("business", e.target.checked)} /> I&apos;m buying for a business (its tax or VAT number is needed)</label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {([["name", "Name or company on the invoice", 120], ["taxNumber", "Tax or VAT number, such as your NIF", 30], ["address", "Address on the invoice", 300]] as const).map(([k, l, max]) => (
            <div key={k}><label className="label" htmlFor={`billing-${k}`}>{l}</label><input id={`billing-${k}`} className="input" required={k === "taxNumber" && d.business} maxLength={max} value={d.billing?.[k] ?? ""} onChange={(e) => setBilling(k, e.target.value)} /></div>
          ))}
        </div>
      </details>

      <fieldset className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
        <legend className="label">Choose your plan</legend>
        <label className={planCard(tier === "blueprint")}>
          <input type="radio" name="plan" className="mr-2 accent-brand" checked={tier === "blueprint"} onChange={() => setTier("blueprint")} />
          <span className="font-semibold">Trip Blueprint · {fmt(blueprintFee, currency)}</span>
          <span className="mt-1 block text-xs text-slate-600">Full plan with direct booking links, ready in about a minute.</span>
        </label>
        <label className={planCard(tier === "assisted")}>
          <input type="radio" name="plan" className="mr-2 accent-brand" checked={tier === "assisted"} onChange={() => setTier("assisted")} />
          <span className="font-semibold">Assisted Booking · {fmt(assistedFee, currency)}</span>
          <span className="mt-1 block text-xs text-slate-600">Blueprint plus a phone call to guide you through booking, on your own card.</span>
        </label>
      </fieldset>

      {tier === "assisted" && <>
        <div><label className="label" htmlFor="phone">Phone number, with country code</label><input id="phone" type="tel" autoComplete="tel" className="input" required maxLength={22} placeholder="+351 912 345 678" value={d.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></div>
        <div><label className="label" htmlFor="callTime">Best time to call, your local time</label>
          <select id="callTime" className="input" value={d.callTime ?? "any"} onChange={(e) => set("callTime", e.target.value as NonNullable<BlueprintDetails["callTime"]>)}>{Object.entries(callTimes).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <p className="text-xs text-slate-600 sm:col-span-2">Our booking assistants work from a call centre in South Africa. They see your name, phone number and trip plan, and will never ask for card details, passwords or PINs.</p>
      </>}

      <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
        <span>I understand Travelfolio sells a planning service, not a travel package. I book and pay suppliers myself. I agree to the <a href="/terms" target="_blank" className="underline">Terms of Use</a> and have read the <a href="/privacy" target="_blank" className="underline">Privacy Policy</a>.</span>
      </label>
      <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" required checked={startNow} onChange={(e) => setStartNow(e.target.checked)} className="mt-0.5" />
        <span>Please start straight away. I understand that I lose my <a href="/terms#cancel" target="_blank" className="underline">14-day right to cancel</a> once {tier === "assisted" ? "my guided booking is finished" : "my Blueprint has been delivered"}.</span>
      </label>
      <div className="sm:col-span-2">
        <button className="btn w-full" disabled={busy}>{busy ? "Redirecting to payment…" : `Pay ${fmt(tier === "assisted" ? assistedFee : blueprintFee, currency)} securely`}</button>
        {err && <p className="mt-2 text-sm text-rose-700">{err}</p>}
        {demoOffer && (
          <button type="button" className="btn-ghost mt-3 w-full" disabled={busy || !agree || !startNow} onClick={() => checkout(true)}>
            Continue with a demo payment instead (no money moves)
          </button>
        )}
      </div>
    </form>
  );
}
