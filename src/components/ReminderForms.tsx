"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useLang } from "./LangProvider";
import { usePost } from "./usePost";

/** Asks for one email about a trip that isn't paid for yet. */
export function ReminderForm({ orderId }: { orderId: string }) {
  const { lang, t } = useLang();
  const router = useRouter();
  const { busy, setBusy, post } = usePost();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await post(`/api/orders/${orderId}/reminder`, { email, lang }, 30);
    if (r.ok) router.refresh(); else setError(r.error);
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-3">
      <label className="label" htmlFor="reminder-email">{t("Not ready to decide? We can email you one reminder, 24 hours after you made this trip.")}</label>
      <div className="flex flex-wrap gap-3">
        <input id="reminder-email" type="email" autoComplete="email" required maxLength={200} className="input max-w-sm" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn-ghost" disabled={busy}>{busy ? t("Sending…") : t("Remind me")}</button>
      </div>
      <p className="mt-1 text-xs text-slate-500">{t("We use your address only for this reminder, and delete it with the trip.")}</p>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
    </form>
  );
}

/** A button rather than stopping at once, because mail programs open links by themselves. */
export function StopRemindersForm() {
  const { lang, t } = useLang();
  const k = useSearchParams().get("k");
  const { busy, setBusy, post } = usePost();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function stop() {
    setBusy(true); setError("");
    const r = await post("/api/stop-reminders", { k, lang }, 30);
    if (r.ok) setDone(true); else setError(r.error);
    setBusy(false);
  }
  if (done) return <p role="status" className="card border-emerald-300 bg-emerald-50 text-sm text-emerald-900">{t("Done. We won't send you any more reminders.")}</p>;
  return <div><button type="button" className="btn" disabled={busy} onClick={stop}>{busy ? t("Sending…") : t("Stop reminders")}</button>{error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}</div>;
}
