"use client";

import { useState } from "react";
import { useLang } from "./LangProvider";

export default function EmailCopyButton({ orderId, email, already }: { orderId: string; email?: string; already: boolean }) {
  const { t } = useLang();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">(already ? "done" : "idle");
  async function send() {
    setState("busy");
    const r = await fetch(`/api/orders/${orderId}/email`, { method: "POST" }).catch(() => null);
    setState(r?.ok ? "done" : "error");
  }
  if (state === "done") return <p className="text-sm text-emerald-700">{email ? t("We'll email a copy to {email}.", { email }) : t("We'll email you a copy.")}</p>;
  return (
    <div>
      <button type="button" className="btn-ghost" onClick={send} disabled={state === "busy"}>{t("Email me a copy of this Blueprint")}</button>
      {state === "error" && <p className="mt-1 text-sm text-rose-700">{t("That didn't work. Please try again.")}</p>}
    </div>
  );
}
