"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Right } from "@/lib/cancel";
import { COMPANY } from "@/lib/company";
import { fmtExact } from "@/lib/currency";
import { useLang } from "./LangProvider";

interface Answer { right: Right; already: boolean; done: boolean }

export default function CancelForm() {
  const { lang, t } = useLang();
  const [d, setD] = useState({ ref: useSearchParams().get("ref") ?? "", email: "", name: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);

  async function send(confirm: boolean) {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...d, confirm, lang }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setAnswer(j);
    } catch (err) {
      setError((err as Error).message || t("That didn't work. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void send(false); };
  const contact = <>{t("If something is wrong with your purchase, or you disagree, write to")} <a href={`mailto:${COMPANY.email}`} className="text-brand underline">{COMPANY.email}</a>.</>;
  const failed = error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>;

  if (answer?.done || answer?.already) return (
    <div role="status" className="card border-emerald-300 bg-emerald-50 text-sm text-emerald-900">
      <b>{answer.done ? t("Your purchase is cancelled.") : t("You've already cancelled this purchase.")}</b>{" "}
      {t("We'll refund you within 14 days, to the way you paid. We'll also email you a confirmation.")}
    </div>
  );
  if (answer && !answer.right.can) return (
    <div role="status" className="card space-y-3 text-sm">
      <p><b>{t("This purchase can't be cancelled here.")}</b>{" "}
        {answer.right.why === "late" ? t("The 14 days to cancel are over.")
          : answer.right.why === "business" ? t("The 14-day right to cancel is for consumers, and this was bought for a business.")
            : answer.right.why === "refunded" ? t("There is nothing left to refund.")
              : t("The service has been delivered, and you agreed at checkout that your right to cancel ends then.")}</p>
      <p>{contact}</p>
      <button type="button" className="btn-ghost" onClick={() => setAnswer(null)}>{t("Back")}</button>
    </div>
  );
  if (answer?.right.can) return (
    <div className="card space-y-4 text-sm">
      <h2 className="text-lg font-semibold">{t("Check and confirm")}</h2>
      <p>{t("I, {name}, cancel my contract for the purchase with booking reference {ref}. Send the confirmation to {email}.", { name: d.name, ref: d.ref, email: d.email })}</p>
      <p><b>{t("Refund: {amount}", { amount: fmtExact(answer.right.amount, answer.right.currency, lang) })}</b>{" "}
        {answer.right.keepsBlueprint ? t("Your Blueprint has already been delivered, so we keep its price and refund the rest.") : t("Your Blueprint will no longer be available.")}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-danger" disabled={busy} onClick={() => send(true)}>{busy ? t("Sending…") : t("Confirm cancellation")}</button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => setAnswer(null)}>{t("Back")}</button>
      </div>
      {failed}
    </div>
  );
  return (
    <form onSubmit={submit} className="card grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2"><label className="label" htmlFor="name">{t("Full name")}</label><input id="name" className="input" autoComplete="name" required maxLength={120} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></div>
      <div><label className="label" htmlFor="ref">{t("Booking reference")}</label><input id="ref" className="input" placeholder="TRV-7K4M9Q" autoComplete="off" required maxLength={40} value={d.ref} onChange={(e) => setD({ ...d, ref: e.target.value })} />
        <p className="mt-1 text-xs text-slate-500">{t("It's on your trip page and your proof of payment.")}</p></div>
      <div><label className="label" htmlFor="email">{t("Email you booked with")}</label><input id="email" type="email" className="input" autoComplete="email" required value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} /></div>
      <div className="md:col-span-2"><button className="btn" disabled={busy}>{busy ? t("Sending…") : t("Continue")}</button>
        <p className="mt-2 text-xs text-slate-500">{t("Nothing is cancelled until you confirm on the next step.")}</p>{failed}</div>
    </form>
  );
}
