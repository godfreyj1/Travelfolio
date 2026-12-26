import Link from "next/link";
import { redirect } from "next/navigation";
import { recordCall, returnCall } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import BlueprintView from "@/components/BlueprintView";
import { requirePage } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { CALL_TIMES, openCall, OUTCOMES } from "@/lib/calls";
import { countryName } from "@/lib/countries";
import { dateTime } from "@/lib/dates";
import { tripTitle } from "@/lib/trip";

export default async function Call(props: PageProps<"/admin/calls/[ref]">) {
  const who = await requirePage("calls");
  const ref = decodeURIComponent((await props.params).ref);
  const o = await openCall(ref, who);
  if (!o) redirect("/admin/calls"); // finished, given back or someone else's
  await audit(who, "Opened the customer's call details", o.id);
  const d = o.details!;
  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/calls" className="text-sm text-brand underline">All assisted bookings</Link>
        <h1 className="mt-2 text-2xl font-bold">{tripTitle(o.check)} <span className="font-mono text-lg text-slate-600">{ref}</span></h1>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card space-y-2 text-sm">
          <h2 className="text-lg font-bold">Customer</h2>
          <p className="text-base"><b>{d.name}</b></p>
          <p className="text-base">{d.phone ? <a className="font-semibold text-brand underline" href={`tel:${d.phone.replace(/[^+\d]/g, "")}`}>{d.phone}</a> : "No phone number. Tell your manager, who can ask the customer by email."}</p>
          {(o.lang === "pt" || o.lang === "br") && <p><b>Ordered in {o.lang === "br" ? "Brazilian" : "European"} Portuguese.</b> The customer may want to speak Portuguese.</p>}
          <p>{countryName(d.country)} · {CALL_TIMES[d.callTime ?? "any"]}, their time</p>
          <p>{o.check.adults} adult{o.check.adults > 1 ? "s" : ""}{o.check.childAges.length ? `, children aged ${o.check.childAges.join(", ")}` : ""} · {d.bags} checked bag{d.bags === 1 ? "" : "s"} each · {d.fareFlex === "changeable" ? "fares must be changeable" : "non-refundable fares are fine"}{d.ground.includes("step_free") ? " · needs step-free access" : ""}</p>
        </section>
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
          <h2 className="mb-2 text-lg font-bold">On every call</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Say you&apos;re calling from Travelfolio, and give the booking reference. Ask them to read back their name.</li>
            <li>The customer books and pays on each supplier&apos;s own site, on their own device.</li>
            <li>Never ask for or listen to card numbers, security codes, passwords or one-time PINs. If they start reading one out, stop them.</li>
            <li>Never pay, book or sign in for them, and never take money for travel.</li>
            <li>Don&apos;t write passport numbers or health details in the notes.</li>
          </ul>
        </section>
      </div>
      <section className="card">
        <h2 className="mb-3 text-lg font-bold">Record a call</h2>
        <ActionForm action={recordCall} hidden={{ ref }} submit="Save call" clear className="grid gap-3 md:grid-cols-2">
          <div><label className="label" htmlFor="outcome">Result</label><select id="outcome" name="outcome" className="input" defaultValue="" required><option value="">Choose</option>{Object.entries(OUTCOMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <p className="mt-1 text-xs text-slate-500">&quot;Finished&quot; closes the booking and hides the customer&apos;s details.</p></div>
          <div><label className="label" htmlFor="note">Note</label><input id="note" name="note" className="input" maxLength={500} placeholder="e.g. Flights and hotel booked, will do trains alone" required /></div>
        </ActionForm>
        <ul className="mt-4 space-y-1 text-sm">{(o.call?.log ?? []).map((l) => <li key={l.at}><span className="text-slate-500">{dateTime(l.at)}</span> · {l.by}: <b>{OUTCOMES[l.outcome]}</b>. {l.note}</li>)}</ul>
        {o.call?.agentId && <div className="mt-4"><ActionForm action={returnCall} hidden={{ ref }} submit="Give this booking back for someone else" variant="link" className="" /></div>}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">The plan, with booking links</h2>
        {o.options?.length ? <BlueprintView check={o.check} options={o.options} itinerary={o.itinerary} checks={o.checks} /> : <p className="card text-sm">There is no plan on this order. Tell your manager.</p>}
      </section>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
