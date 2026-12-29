"use client";

import { useState } from "react";
import { href } from "@/lib/i18n";
import { useLang } from "./LangProvider";
import { usePost } from "./usePost";

/** Makes a read-only link for travel companions and copies it. The link also stays on screen, in case copying isn't allowed. */
export default function ShareButton({ orderId }: { orderId: string }) {
  const { lang, t } = useLang();
  const { busy, setBusy, post } = usePost();
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copy(url: string) {
    setCopied(await navigator.clipboard.writeText(url).then(() => true, () => false));
  }
  async function share() {
    setBusy(true); setError("");
    const r = await post<{ key: string }>(`/api/orders/${orderId}/share`, { lang }, 20);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    const url = window.location.origin + href(lang, `/shared/${r.data.key}`);
    setLink(url);
    await copy(url);
  }

  if (!link) return (
    <div>
      <button type="button" className="btn-ghost" disabled={busy} onClick={share}>{t("Share with travel companions")}</button>
      {error && <p role="alert" className="mt-1 text-sm text-rose-700">{error}</p>}
    </div>
  );
  return (
    <div className="w-full max-w-xl text-sm">
      <label className="label" htmlFor={`share-${orderId}`}>{t("Link for your travel companions")}</label>
      <div className="flex gap-2">
        <input id={`share-${orderId}`} className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
        <button type="button" className="btn-ghost flex-none" onClick={() => copy(link)}>{t(copied ? "Copied" : "Copy")}</button>
      </div>
      <p role="status" className="mt-1 text-xs text-slate-600">{t("It shows the plan only, not your name or payment. Anyone with the link can open it.")}</p>
    </div>
  );
}
