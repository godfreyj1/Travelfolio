import { setVat } from "@/app/admin/actions";
import { countryName } from "@/lib/countries";
import { dateTime } from "@/lib/dates";
import type { Payment } from "@/lib/types";
import { proofOf, TREATMENT, vatOf } from "@/lib/vat";
import ActionForm from "./ActionForm";

/** How VAT was decided for one payment, the proof behind it, and a way to correct it. */
export default function VatPanel({ orderId, p }: { orderId: string; p: Payment }) {
  const v = vatOf(p);
  if (!v) return null;
  const pl = p.place;
  const rows = pl ? [
    ["Customer said", `${countryName(pl.country)}${pl.business ? ", business" : ""}`],
    ...proofOf(pl).map((x) => [x.what, x.country ? countryName(x.country) : "Not available"]),
    ...(pl.address ? [["Address", pl.address]] : []),
    ...(pl.ip && pl.ip !== "local" ? [["IP address", pl.ip]] : []),
    ...(pl.taxNumber ? [["Tax number", pl.taxNumber]] : []),
    ...(pl.vatCheck ? [["EU VAT number check", `${{ valid: "Valid", invalid: "Not valid", unknown: "The EU service didn't answer" }[pl.vatCheck.status]}, ${dateTime(pl.vatCheck.at)}${pl.vatCheck.name ? `, ${pl.vatCheck.name}` : ""}`]] : []),
  ] : [];
  return (
    <details className={`rounded-lg p-3 ${v.review ? "bg-amber-50" : "bg-slate-50"}`} open={v.review || Boolean(v.by)}>
      <summary className="cursor-pointer"><b>{TREATMENT[v.treatment]}</b>{v.rate > 0 ? `, ${v.rate}%` : ""}{v.review && <b className="text-amber-900"> · needs checking</b>}</summary>
      <p className="mt-2 text-slate-600">{v.reason}{v.by ? ` (${v.by}, ${dateTime(v.decidedAt)})` : ""}</p>
      {p.vatFix && p.vat && p.vat.treatment !== p.vatFix.treatment && <p className="mt-1 text-slate-600">First handed over as: {TREATMENT[p.vat.treatment]}, {p.vat.rate}%.</p>}
      {pl?.simulated && <p className="mt-1 text-slate-600">Demo payment: the address and card are made up to match.</p>}
      <dl className="mt-3 grid gap-x-6 gap-y-1 md:grid-cols-[180px_1fr]">{rows.map(([k, x]) => <div key={k} className="contents"><dt className="text-slate-600">{k}</dt><dd className="break-words">{x}</dd></div>)}</dl>
      {v.treatment !== "not_registered" && (
        <ActionForm action={setVat} hidden={{ orderId, paymentRef: p.ref }} submit="Save VAT decision" variant="btn-ghost" className="mt-4 grid gap-3 md:grid-cols-2">
          <div><label className="label" htmlFor={`v-${p.ref}`}>VAT for this sale</label>
            <select id={`v-${p.ref}`} name="to" className="input" defaultValue={v.treatment}>
              {(["portugal", "outside_eu", "eu_business", "country"] as const).map((t) => <option key={t} value={t}>{TREATMENT[t]}</option>)}
            </select></div>
          <div><label className="label" htmlFor={`n-${p.ref}`}>What you checked</label><input id={`n-${p.ref}`} name="note" className="input" maxLength={300} placeholder="e.g. Customer sent a utility bill" required /></div>
        </ActionForm>
      )}
    </details>
  );
}
