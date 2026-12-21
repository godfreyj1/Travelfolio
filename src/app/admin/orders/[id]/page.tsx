import { notFound, redirect } from "next/navigation";
import ReviewPanel from "@/components/ReviewPanel";
import { isAdmin } from "@/lib/admin";
import { fmt } from "@/lib/currency";
import { getOrder } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

export default async function AdminOrder(props: PageProps<"/admin/orders/[id]">) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { id } = await props.params;
  const o = await getOrder(id);
  if (!o) notFound();
  const d = o.details;
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <h1 className="text-2xl font-bold">Review order <span className="font-mono">{o.id}</span></h1>
      <p className="mt-1 text-sm text-slate-600">Status: {o.status} · Fee {o.fee ? fmt(o.fee.amount, o.fee.currency) : "-"} · Paid ref {o.paymentRef}</p>
      <div className="card my-6 grid gap-2 text-sm md:grid-cols-3">
        <p><b>Trip:</b> {tripTitle(o.check)}, {o.check.departDate}, {o.check.days} days, ±{o.check.flexDays}d</p>
        <p><b>Cabin:</b> {o.check.cabin}{o.check.returnCabin ? ` / ${o.check.returnCabin}` : ""}</p>
        <p><b>Party:</b> {o.check.adults} adults, children {o.check.childAges.join(", ") || "none"}, {o.check.rooms} room(s)</p>
        <p><b>Cap:</b> {fmt(o.check.budget, o.check.currency)}</p>
        <p><b>Hotel level:</b> {o.check.hotelStars}★ · <b>Routing:</b> {o.check.routing}</p>
        <p><b>Holiday:</b> {(o.check.holidayTypes ?? []).join(", ") || "not given"} · <b>Reason:</b> {o.check.reason}</p>
        {o.demoPayment && <p className="font-semibold text-amber-700">Demo payment (no money received)</p>}
        {o.emailRequestedAt && <p className="font-semibold text-brand md:col-span-3">Customer asked for an email copy on {new Date(o.emailRequestedAt).toUTCString()}. Send them: /order/{o.id}</p>}
        {d && <>
          <p><b>Traveller:</b> {d.name} ({d.email})</p>
          <p><b>Passport:</b> {d.nationality}{d.secondNationality ? ` + ${d.secondNationality}` : ""}</p>
          <p><b>Bags/fare:</b> {d.bags} bag(s), {d.fareFlex}</p>
          <p><b>Stops:</b> max {d.maxStops}, min layover {d.minLayoverHours}h</p>
          <p><b>Stay:</b> {d.neighbourhood}</p>
          <p><b>Ground:</b> {d.ground.join(", ")}</p>
          <p><b>Protect:</b> {d.priority}</p>
          {d.notes && <p className="md:col-span-3"><b>Notes:</b> {d.notes}</p>}
        </>}
      </div>
      {o.options ? <ReviewPanel order={o} /> : <p className="text-sm">Draft not ready yet. Refresh in a minute.</p>}
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
