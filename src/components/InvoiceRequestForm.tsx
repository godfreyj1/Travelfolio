"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useLang } from "./LangProvider";

export default function InvoiceRequestForm() {
  const { lang, t } = useLang();
  const ref = useSearchParams().get("ref") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setState("busy"); setError("");
    try {
      const r = await fetch("/api/invoice-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, lang }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setState("done");
    } catch (err) {
      setError((err as Error).message || t("That didn't work. Please try again."));
      setState("idle");
    }
  }

  if (state === "done") return <div role="status" className="card border-emerald-300 bg-emerald-50 text-sm text-emerald-900"><b>{t("We've got your request.")}</b> {t("We'll email the invoice to the address you booked with.")}</div>;
  return (
    <form onSubmit={send} className="card grid gap-4 md:grid-cols-2">
      <div><label className="label" htmlFor="ref">{t("Booking reference")}</label><input id="ref" name="ref" defaultValue={ref} className="input" placeholder="TRV-7K4M9Q" autoComplete="off" required maxLength={40} />
        <p className="mt-1 text-xs text-slate-500">{t("It's on your trip page and your proof of payment.")}</p></div>
      <div><label className="label" htmlFor="email">{t("Email you booked with")}</label><input id="email" name="email" type="email" autoComplete="email" className="input" required /></div>
      <p className="text-sm text-slate-600 md:col-span-2">{t("Only fill in the rest if you want something different on the invoice. If it has already been issued, we may need to correct it.")}</p>
      <div><label className="label" htmlFor="name">{t("Name or company on the invoice (optional)")}</label><input id="name" name="name" autoComplete="organization" className="input" maxLength={120} /></div>
      <div><label className="label" htmlFor="taxNumber">{t("Tax or VAT number (optional)")}</label><input id="taxNumber" name="taxNumber" className="input" maxLength={30} />
        <p className="mt-1 text-xs text-slate-500">{t("For example your NIF in Portugal.")}</p></div>
      <div><label className="label" htmlFor="address">{t("Billing address (optional)")}</label><textarea id="address" name="address" rows={3} autoComplete="street-address" className="input" maxLength={300} /></div>
      <div><label className="label" htmlFor="country">{t("Country (optional)")}</label><input id="country" name="country" autoComplete="country-name" className="input" maxLength={60} /></div>
      <div className="md:col-span-2"><label className="label" htmlFor="note">{t("Anything else, such as a purchase order number (optional)")}</label><input id="note" name="note" className="input" maxLength={500} /></div>
      <div className="md:col-span-2"><button className="btn" disabled={state === "busy"}>{state === "busy" ? t("Sending…") : t("Send me my invoice")}</button>
        {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}</div>
    </form>
  );
}
