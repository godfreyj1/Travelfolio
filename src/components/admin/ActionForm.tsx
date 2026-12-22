"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import type { Result } from "@/app/admin/actions";

/** A form that runs a server action, keeps what was typed if it fails, and shows the outcome. */
export default function ActionForm({ action, submit, children, className = "space-y-3", variant = "btn", clear = false, hidden = {} }: {
  action: (f: FormData) => Promise<Result>;
  submit: string;
  children?: ReactNode;
  className?: string;
  variant?: "btn" | "btn-ghost" | "btn-danger" | "link";
  clear?: boolean; // empty the form after success
  hidden?: Record<string, string>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true); setResult(null);
    try {
      const r = await action(new FormData(form));
      setResult(r ?? null);
      if (r?.ok && clear) form.reset();
      router.refresh();
    } catch {
      setResult({ error: "That didn't reach the server. Check your connection and refresh before trying again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={className}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <button className={variant === "link" ? "text-sm font-semibold text-brand underline disabled:opacity-60" : variant} disabled={busy}>{busy ? "Working…" : submit}</button>
      <p role="status" className={`text-sm empty:hidden ${result?.error ? "text-rose-700" : "text-emerald-700"}`}>{result?.error ?? result?.ok}</p>
    </form>
  );
}
