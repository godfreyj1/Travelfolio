"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useLang } from "./LangProvider";

/** Sends a customer's click on their trip page to the server, then shows the page's new state. */
function useSend(path: string) {
  const { lang, t } = useLang();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(body: object) {
    setBusy(true); setError("");
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, lang }) });
      if (!r.ok) throw new Error((await r.json()).error);
      router.refresh();
    } catch (e) {
      setError((e as Error).message || t("That didn't work. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  return { t, busy, send, failed: error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p> };
}

/** Accept or decline the closest plan. Declining can't be undone, so it asks twice. */
export function ChoiceButtons({ orderId, offeredAt }: { orderId: string; offeredAt: string }) {
  const { t, busy, send, failed } = useSend(`/api/orders/${orderId}/choice`);
  const [sure, setSure] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {sure ? <>
          <button type="button" className="btn-danger" disabled={busy} onClick={() => send({ offeredAt, accept: false })}>{busy ? t("Sending…") : t("Yes, decline and refund me")}</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => setSure(false)}>{t("Back")}</button>
        </> : <>
          <button type="button" className="btn" disabled={busy} onClick={() => send({ offeredAt, accept: true })}>{busy ? t("Sending…") : t("Accept and open my Blueprint")}</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => setSure(true)}>{t("Decline and get a full refund")}</button>
        </>}
      </div>
      {failed}
    </div>
  );
}

export function ConfirmEmailForm({ orderId, email }: { orderId: string; email: string }) {
  const { t, busy, send, failed } = useSend(`/api/orders/${orderId}/confirmation`);
  const [to, setTo] = useState(email);
  const submit = (e: FormEvent) => { e.preventDefault(); void send({ email: to }); };
  return (
    <form onSubmit={submit} className="mt-4">
      <label className="label" htmlFor="confirm-email">{t("Your email address")}</label>
      <div className="flex flex-wrap gap-3">
        <input id="confirm-email" type="email" autoComplete="email" required maxLength={200} className="input max-w-sm" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="btn" disabled={busy}>{busy ? t("Sending…") : t("Send the confirmation again")}</button>
      </div>
      {failed}
    </form>
  );
}

export function RecheckButton({ orderId }: { orderId: string }) {
  const { t, busy, send, failed } = useSend(`/api/orders/${orderId}/recheck`);
  return <div className="mt-3"><button type="button" className="btn-ghost" disabled={busy} onClick={() => send({})}>{busy ? t("Checking prices…") : t("Recheck my prices")}</button>{failed}</div>;
}
