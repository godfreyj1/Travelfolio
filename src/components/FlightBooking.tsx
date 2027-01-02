"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useLang } from "./LangProvider";
import { usePost } from "./usePost";

/** Asks for today's price, then opens the page to book on. */
export function BookFlightsButton({ orderId, plan, again = false }: { orderId: string; plan: string; again?: boolean }) {
  const { lang, t } = useLang();
  const { busy, setBusy, post } = usePost();
  const [error, setError] = useState("");
  async function go() {
    setBusy(true); setError("");
    const r = await post<{ url: string }>(`/api/orders/${orderId}/flights`, { plan, lang }, 45);
    if (r.ok) return window.location.assign(r.data.url);
    setError(r.error); setBusy(false);
  }
  return (
    <div className="mt-2">
      <button type="button" className={again ? "btn" : "btn !px-3 !py-2 !text-xs"} disabled={busy} onClick={go}>{busy ? t("Checking today's price…") : again ? t("Check today's price again") : t("Book these flights with us")}</button>
      {error && <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
    </div>
  );
}

interface Person { title: string; gender: string; givenName: string; familyName: string; bornOn: string; email: string; phone: string; passport: { number: string; country: string; expires: string } }
const EMPTY: Person = { title: "", gender: "", givenName: "", familyName: "", bornOn: "", email: "", phone: "", passport: { number: "", country: "", expires: "" } };

/** One block per passenger. `ages`: null for adults, who each need their own email and phone. */
export function FlightForm({ bookingKey, ages, passports, price, email, countries }: { bookingKey: string; ages: Array<number | null>; passports: boolean; price: string; email: string; countries: Array<{ code: string; name: string }> }) {
  const { lang, t } = useLang();
  const router = useRouter();
  const { busy, setBusy, post } = usePost();
  const [people, setPeople] = useState<Person[]>(ages.map((a, i) => ({ ...EMPTY, email: a === null && ages.indexOf(null) === i ? email : "" })));
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const set = (i: number, patch: Partial<Person>) => setPeople((all) => all.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const travellers = people.map((p, i) => ({ ...p, email: ages[i] === null ? p.email : undefined, phone: ages[i] === null ? p.phone : undefined, passport: passports ? p.passport : undefined }));
    const r = await post<{ url: string; refresh: boolean }>(`/api/flights/${bookingKey}`, { travellers, agree, lang }, 45);
    if (r.ok) return window.location.assign(r.data.url);
    if (r.data?.refresh) { setAgree(false); router.refresh(); }
    setError(r.error); setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {people.map((p, i) => {
        const id = (k: string) => `p${i}-${k}`;
        const text = (k: "givenName" | "familyName" | "email" | "phone", label: string, more: object) => (
          <div><label className="label" htmlFor={id(k)}>{label}</label><input id={id(k)} className="input" required value={p[k]} onChange={(e) => set(i, { [k]: e.target.value })} {...more} /></div>
        );
        const pass = (patch: Partial<Person["passport"]>) => set(i, { passport: { ...p.passport, ...patch } });
        return (
          <fieldset key={i} className="card grid gap-4 md:grid-cols-2">
            <legend className="sr-only">{t("Passenger {n}", { n: i + 1 })}</legend>
            <p aria-hidden className="font-semibold md:col-span-2">{t("Passenger {n}", { n: i + 1 })} · {ages[i] === null ? t("adult") : t("aged {n} on the last flight", { n: ages[i]! })}</p>
            <div><label className="label" htmlFor={id("title")}>{t("Title")}</label>
              <select id={id("title")} className="input" required value={p.title} onChange={(e) => set(i, { title: e.target.value })}>
                <option value="">{t("Choose one")}</option><option value="mr">{t("Mr")}</option><option value="ms">{t("Ms")}</option><option value="mrs">{t("Mrs")}</option><option value="miss">{t("Miss")}</option><option value="dr">{t("Dr")}</option>
              </select></div>
            <div><label className="label" htmlFor={id("gender")}>{t("Sex, as in the passport")}</label>
              <select id={id("gender")} className="input" required value={p.gender} onChange={(e) => set(i, { gender: e.target.value })}>
                <option value="">{t("Choose one")}</option><option value="f">{t("Female")}</option><option value="m">{t("Male")}</option>
              </select></div>
            {text("givenName", t("First names, as in the passport"), { maxLength: 60, autoComplete: "off" })}
            {text("familyName", t("Last name, as in the passport"), { maxLength: 60, autoComplete: "off" })}
            <div><label className="label" htmlFor={id("born")}>{t("Date of birth")}</label><input id={id("born")} type="date" className="input" required value={p.bornOn} onChange={(e) => set(i, { bornOn: e.target.value })} /></div>
            {ages[i] === null && text("email", t("This passenger's email"), { type: "email", maxLength: 200 })}
            {ages[i] === null && text("phone", t("Mobile phone, with country code"), { type: "tel", placeholder: "+351 912 345 678", maxLength: 30 })}
            {passports && <>
              <div><label className="label" htmlFor={id("pass")}>{t("Passport number")}</label><input id={id("pass")} className="input" required autoComplete="off" maxLength={20} value={p.passport.number} onChange={(e) => pass({ number: e.target.value })} /></div>
              <div><label className="label" htmlFor={id("issuer")}>{t("Country that issued it")}</label>
                <select id={id("issuer")} className="input" required value={p.passport.country} onChange={(e) => pass({ country: e.target.value })}>
                  <option value="">{t("Choose one")}</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select></div>
              <div><label className="label" htmlFor={id("expires")}>{t("Passport valid until")}</label><input id={id("expires")} type="date" className="input" required value={p.passport.expires} onChange={(e) => pass({ expires: e.target.value })} /></div>
            </>}
          </fieldset>
        );
      })}
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>{t("The names match the passports. I accept the airline's conditions and the change and refund rules above.")}</span></label>
      <div>
        <button className="btn" disabled={busy || !agree}>{busy ? t("Checking the price…") : t("Hold {amount} on my card and book", { amount: price })}</button>
        <p className="mt-2 text-xs text-slate-500">{t("Your card is charged only once the airline confirms the booking. If it doesn't, the hold is released. Cards only.")}</p>
        {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      </div>
    </form>
  );
}
