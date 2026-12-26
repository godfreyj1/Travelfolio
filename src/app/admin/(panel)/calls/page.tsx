import Link from "next/link";
import { claimCall } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requirePage } from "@/lib/admin";
import { callLists, type CallRow } from "@/lib/calls";
import { dayMonthYear, hoursSince } from "@/lib/dates";

function Table({ rows, empty, mode }: { rows: CallRow[]; empty: string; mode: "waiting" | "taken" | "finished" }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Booking</th><th>Trip</th><th>Customer in</th><th>Best time, their time</th><th>{mode === "finished" ? "Agent" : "Waiting"}</th><th>{mode === "waiting" ? "" : "Calls"}</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={6} className="text-center text-slate-500">{empty}</td></tr>}
          {rows.map((r) => (
            <tr key={r.ref}>
              <td className="whitespace-nowrap font-mono">{mode === "taken" ? <Link prefetch={false} className="text-brand underline" href={`/admin/calls/${encodeURIComponent(r.ref)}`}>{r.ref}</Link> : r.ref}{r.test && <span className="ml-2 rounded bg-violet-100 px-2 py-0.5 font-sans text-xs text-violet-800">Test</span>}</td>
              <td>{r.trip}<p className="text-slate-600">Departs {dayMonthYear(r.departs)}</p></td>
              <td>{r.country}</td>
              <td>{r.when}</td>
              <td className={`whitespace-nowrap ${mode !== "finished" && hoursSince(r.since) >= 24 ? "font-bold text-rose-700" : ""}`}>{mode === "finished" ? r.agent : `${hoursSince(r.since)} h`}{mode === "taken" && !r.mine && <p className="font-normal text-slate-600">{r.agent}</p>}</td>
              <td>{mode === "waiting" ? <ActionForm action={claimCall} hidden={{ ref: r.ref }} submit="Take this booking" variant="link" className="" /> : r.tries}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Calls() {
  const who = await requirePage("calls");
  const { waiting, taken, finished, notReady } = await callLists(who);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Assisted bookings</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Take a booking to see the customer&apos;s name, number and plan. {notReady > 0 && `${notReady} more ${notReady === 1 ? "is" : "are"} paid for but the Blueprint isn't ready yet.`}</p>
      </div>
      <section><h2 className="mb-3 text-lg font-bold">Waiting for a call, oldest first</h2><Table rows={waiting} empty="Nobody is waiting." mode="waiting" /></section>
      <section><h2 className="mb-3 text-lg font-bold">{who.role === "owner" ? "Being worked on" : "Yours"}</h2><Table rows={taken} empty="None right now." mode="taken" /></section>
      <section><h2 className="mb-3 text-lg font-bold">Finished</h2><Table rows={finished} empty="None yet." mode="finished" /></section>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
