"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function InvoiceRequestForm() {
  const ref = useSearchParams().get("ref") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setState("busy"); setError("");
    try {
      const r = await fetch("/api/invoice-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setState("done");
    } catch (err) {
      setError((err as Error).message || "That didn't work. Please try again.");
      setState("idle");
    }
  }

  if (state === "done") return <div role="status" className="card border-emerald-300 bg-emerald-50 text-sm text-emerald-900"><b>We&apos;ve got your request.</b> We&apos;ll email the invoice to the address you booked with.</div>;
  return (
    <form onSubmit={send} className="card grid gap-4 md:grid-cols-2">
      <div><label className="label" htmlFor="ref">Booking reference</label><input id="ref" name="ref" defaultValue={ref} className="input" placeholder="TRV-7K4M9Q" autoComplete="off" required maxLength={40} />
        <p className="mt-1 text-xs text-slate-500">It&apos;s on your trip page and your proof of payment.</p></div>
      <div><label className="label" htmlFor="email">Email you booked with</label><input id="email" name="email" type="email" autoComplete="email" className="input" required /></div>
      <p className="text-sm text-slate-600 md:col-span-2">Only fill in the rest if you want something different on the invoice. If it has already been issued, we may need to correct it.</p>
      <div><label className="label" htmlFor="name">Name or company on the invoice (optional)</label><input id="name" name="name" autoComplete="organization" className="input" maxLength={120} /></div>
      <div><label className="label" htmlFor="taxNumber">Tax or VAT number (optional)</label><input id="taxNumber" name="taxNumber" className="input" maxLength={30} />
        <p className="mt-1 text-xs text-slate-500">For example your NIF in Portugal.</p></div>
      <div><label className="label" htmlFor="address">Billing address (optional)</label><textarea id="address" name="address" rows={3} autoComplete="street-address" className="input" maxLength={300} /></div>
      <div><label className="label" htmlFor="country">Country (optional)</label><input id="country" name="country" autoComplete="country-name" className="input" maxLength={60} /></div>
      <div className="md:col-span-2"><label className="label" htmlFor="note">Anything else, such as a purchase order number (optional)</label><input id="note" name="note" className="input" maxLength={500} /></div>
      <div className="md:col-span-2"><button className="btn" disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Send me my invoice"}</button>
        {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}</div>
    </form>
  );
}
