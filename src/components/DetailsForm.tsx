"use client";

import { useState } from "react";
import { startNowWords } from "@/lib/agreement";
import { fmt as money } from "@/lib/currency";
import { href } from "@/lib/i18n";
import { useLang } from "./LangProvider";
import { usePost } from "./usePost";
import type { BillingDetails, BlueprintDetails, Currency } from "@/lib/types";

/** The chosen plan must stand out at a glance: visible button, blue edge and tint. */
const planCard = (chosen: boolean) => `card cursor-pointer !p-4 ${chosen ? "!border-brand !bg-brand-soft ring-2 ring-brand/40" : "hover:!border-brand"}`;

export default function DetailsForm({ offerReminder, orderId, currency, blueprintFee, assistedFee, direct, ownFlights, home, countries, callTimes }: { offerReminder: boolean; orderId: string; currency: Currency; blueprintFee: number; assistedFee: number | null; direct: boolean; ownFlights: boolean; home: boolean; countries: Array<{ code: string; name: string }>; callTimes: Record<string, string> }) {
  const { lang, t } = useLang();
  const fmt = (n: number, c: Currency) => money(n, c, lang);
  const [d, setD] = useState<BlueprintDetails>({
    email: "", name: "", nationality: "", bags: ownFlights ? 0 : 1, fareFlex: "nonrefundable", maxStops: direct ? 0 : 2, minLayoverHours: 1.5,
    neighbourhood: "rail", ground: ["public"], priority: ownFlights ? "hotel" : "cabin", notes: "", country: "",
  });
  const [tier, setTier] = useState<"blueprint" | "assisted">("blueprint");
  const [agree, setAgree] = useState(false);
  const [remind, setRemind] = useState(false);
  const [startNow, setStartNow] = useState(false);
  const { busy, setBusy, post } = usePost();
  const [err, setErr] = useState<string | null>(null);
  const [demoOffer, setDemoOffer] = useState(false);
  const [start, right, ends] = startNowWords(tier, t);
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
    const r = await post<{ url: string; demoAvailable: boolean }>(`/api/orders/${orderId}/checkout`,
      { tier, demo, agree, startNow, remind, lang, details: { ...d, phone: tier === "assisted" ? d.phone : undefined, secondNationality: d.secondNationality || undefined } }, 60);
    if (!r.ok) { setErr(r.error); setDemoOffer(Boolean(r.data?.demoAvailable)); setBusy(false); return; }
    window.location.href = r.data.url;
  }

  function pay(e: React.FormEvent) {
    e.preventDefault();
    checkout(false);
  }

  return (
    <form onSubmit={pay} className="card grid gap-4 sm:grid-cols-2">
      <div><label className="label" htmlFor="name">{t("Full name")}</label><input id="name" className="input" required value={d.name} onChange={(e) => set("name", e.target.value)} /></div>
      <div><label className="label" htmlFor="email">{t("Email (for your proof of payment)")}</label><input id="email" type="email" className="input" required value={d.email} onChange={(e) => set("email", e.target.value)} /></div>
      <div><label className="label" htmlFor="nat">{t("Passport nationality")}</label><input id="nat" className="input" required placeholder={t("e.g. South Africa")} value={d.nationality} onChange={(e) => set("nationality", e.target.value)} /></div>
      <div><label className="label" htmlFor="nat2">{t("Second passport (optional)")}</label><input id="nat2" className="input" value={d.secondNationality ?? ""} onChange={(e) => set("secondNationality", e.target.value)} /></div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="country">{t("Country you live in")}</label>
        <select id="country" className="input" required value={d.country} onChange={(e) => set("country", e.target.value)}>
          <option value="">{t("Choose a country")}</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-500">{t("We use this, your billing address, your card's country and your internet address to work out VAT. The price stays the same. If you're buying for a business, choose the country it's based in.")}</p>
      </div>
      {!ownFlights && <div>
        <label className="label" htmlFor="bags">{t("Checked bags per person")}</label>
        <select id="bags" className="input" value={d.bags} onChange={(e) => set("bags", Number(e.target.value) as 0 | 1 | 2)}>
          <option value={0}>{t("Carry-on only")}</option><option value={1}>{t("1 checked bag")}</option><option value={2}>{t("2 checked bags")}</option>
        </select>
      </div>}
      {!ownFlights && <div>
        <label className="label" htmlFor="flex">{t("Fare flexibility")}</label>
        <select id="flex" className="input" value={d.fareFlex} onChange={(e) => set("fareFlex", e.target.value as BlueprintDetails["fareFlex"])}>
          <option value="nonrefundable">{t("Non-refundable is fine")}</option><option value="changeable">{t("Must be changeable")}</option>
        </select>
      </div>}
      {!direct && !ownFlights && <div>
        <label className="label" htmlFor="stops">{t("Max stops")}</label>
        <select id="stops" className="input" value={d.maxStops} onChange={(e) => set("maxStops", Number(e.target.value) as 0 | 1 | 2)}>
          <option value={1}>{t("Up to 1 stop")}</option><option value={2}>{t("Up to 2 stops")}</option>
        </select>
      </div>}
      {!direct && !ownFlights && <div>
        <label className="label" htmlFor="lay">{t("Shortest connection")}</label>
        <select id="lay" className="input" value={d.minLayoverHours} onChange={(e) => set("minLayoverHours", Number(e.target.value))}>
          <option value={1.5}>{t("90 minutes (minimum)")}</option><option value={2}>{t("2 hours")}</option><option value={3}>{t("3 hours or more")}</option>
        </select>
      </div>}
      <div>
        <label className="label" htmlFor="hood">{t("Where to stay")}</label>
        <select id="hood" className="input" value={d.neighbourhood} onChange={(e) => set("neighbourhood", e.target.value as BlueprintDetails["neighbourhood"])}>
          <option value="central">{t("Central, walkable")}</option><option value="rail">{t("Near rail/metro")}</option><option value="any">{t("Anywhere cheapest")}</option>
        </select>
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="label">{t("Getting around")}</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {([["public", "Public rail/metro OK"], ["private_transfer", "Private airport transfer"], ["rental_car", "Rental car"], ["step_free", "Step-free access needed"], ["self", "I'll arrange it myself, as needed"]] as const).map(([g, l]) => (
            <label key={g} className="flex items-center gap-2"><input type="checkbox" checked={d.ground.includes(g)} onChange={() => toggleGround(g)} />{t(l)}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className="label">{t("When the budget is tight, protect…")}</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {([["cabin", "My cabin class"], ["hotel", home ? "My level of stay" : "My hotel standard"], ["sightseeing", "My sightseeing"]] as const).filter(([p]) => !ownFlights || p !== "cabin").map(([p, l]) => (
            <label key={p} className="flex items-center gap-2"><input type="radio" name="priority" checked={d.priority === p} onChange={() => set("priority", p)} />{t(l)}</label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2"><label className="label" htmlFor="notes">{t("Anything else? (optional)")}</label><textarea id="notes" className="input" rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} /><p className="mt-1 text-xs text-slate-500">{t("Please don't write health details, passport numbers or card details here.")}</p></div>

      <details className="rounded-lg border border-slate-200 p-4 text-sm sm:col-span-2">
        <summary className="cursor-pointer font-semibold text-brand">{t("Add a company name or tax number to the invoice (optional)")}</summary>
        <p className="mt-2 text-xs text-slate-600">{t("Add these now if you need them: an invoice often can't be changed once it's issued.")}</p>
        <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={d.business ?? false} onChange={(e) => set("business", e.target.checked)} /> {t("I'm buying for a business (its tax or VAT number is needed)")}</label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {([["name", "Name or company on the invoice", 120], ["taxNumber", "Tax or VAT number, such as your NIF", 30], ["address", "Address on the invoice", 300]] as const).map(([k, l, max]) => (
            <div key={k}><label className="label" htmlFor={`billing-${k}`}>{t(l)}</label><input id={`billing-${k}`} className="input" required={k === "taxNumber" && d.business} maxLength={max} value={d.billing?.[k] ?? ""} onChange={(e) => setBilling(k, e.target.value)} /></div>
          ))}
        </div>
      </details>

      {assistedFee !== null && <fieldset className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
        <legend className="label">{t("Choose your plan")}</legend>
        <label className={planCard(tier === "blueprint")}>
          <input type="radio" name="plan" className="mr-2 accent-brand" checked={tier === "blueprint"} onChange={() => setTier("blueprint")} />
          <span className="font-semibold">{t("Trip Blueprint")} · {fmt(blueprintFee, currency)}</span>
          <span className="mt-1 block text-xs text-slate-600">{t("Full plan with direct booking links, ready in about a minute.")}</span>
        </label>
        <label className={planCard(tier === "assisted")}>
          <input type="radio" name="plan" className="mr-2 accent-brand" checked={tier === "assisted"} onChange={() => setTier("assisted")} />
          <span className="font-semibold">{t("Assisted Booking")} · {fmt(assistedFee, currency)}</span>
          <span className="mt-1 block text-xs text-slate-600">{t("Blueprint plus a phone call to guide you through booking, on your own card.")}</span>
        </label>
      </fieldset>}

      {tier === "assisted" && <>
        <div><label className="label" htmlFor="phone">{t("Phone number, with country code")}</label><input id="phone" type="tel" autoComplete="tel" className="input" required maxLength={22} placeholder="+351 912 345 678" value={d.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></div>
        <div><label className="label" htmlFor="callTime">{t("Best time to call, your local time")}</label>
          <select id="callTime" className="input" value={d.callTime ?? "any"} onChange={(e) => set("callTime", e.target.value as NonNullable<BlueprintDetails["callTime"]>)}>{Object.entries(callTimes).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></div>
        <p className="text-xs text-slate-600 sm:col-span-2">{t("Our booking assistants work from a call centre in South Africa. They see your name, phone number and trip plan, and will never ask for card details, passwords or PINs.")}</p>
      </>}

      <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
        <span>{t("I understand Travelfolio sells a planning service, not a travel package. I book and pay suppliers myself. I agree to the")} <a href={href(lang, "/terms")} target="_blank" className="underline">{t("Terms of Use")}</a> {t("and have read the")} <a href={href(lang, "/privacy")} target="_blank" className="underline">{t("Privacy Policy")}</a>.</span>
      </label>
      <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" required checked={startNow} onChange={(e) => setStartNow(e.target.checked)} className="mt-0.5" />
        <span>{start} <a href={href(lang, "/terms#cancel")} target="_blank" className="underline">{right}</a> {ends}</span>
      </label>
      {offerReminder && <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} className="mt-0.5" />
        <span>{t("Optional: if I don't finish paying, email me one reminder 24 hours after I made this trip.")}</span>
      </label>}
      <div className="sm:col-span-2">
        <button className="btn w-full" disabled={busy}>{busy ? t("Redirecting to payment…") : t("Pay {amount} securely", { amount: fmt(tier === "assisted" && assistedFee !== null ? assistedFee : blueprintFee, currency) })}</button>
        <ul className="mt-3 space-y-1 text-xs text-slate-600">
          <li>{t("One payment, no subscription. The price includes any VAT.")}</li>
          <li>{t("If the closest plan needs a trade-off, you see it first and can decline it for a full refund.")}</li>
          <li>{t("For 48 hours after delivery, you get one free change (level of stay, or dates by up to 3 days) and one free recheck of the prices that came from our suppliers.")}</li>
        </ul>
        {currency === "BRL" && <p className="mt-2 text-xs text-slate-600">{t("Payments in reais go to a company outside Brazil, so your bank or card company may add Brazil's IOF tax (3.5% in December 2026) to this price.")}</p>}
        {err && <p role="alert" className="mt-2 text-sm text-rose-700">{err}</p>}
        {demoOffer && (
          <button type="button" className="btn-ghost mt-3 w-full" disabled={busy || !agree || !startNow} onClick={() => checkout(true)}>
            {t("Continue with a demo payment instead (no money moves)")}
          </button>
        )}
      </div>
    </form>
  );
}
