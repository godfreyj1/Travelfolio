import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { fmt } from "@/lib/currency";
import { liveProviders } from "@/lib/providers";
import { listOrders } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

const BADGE: Record<string, string> = {
  awaiting_payment: "bg-slate-100 text-slate-600", paid: "bg-amber-100 text-amber-800", drafted: "bg-amber-100 text-amber-800",
  in_review: "bg-sky-100 text-sky-800", published: "bg-emerald-100 text-emerald-800", refunded: "bg-rose-100 text-rose-800",
};

function hoursSince(iso: string) {
  return Math.round((new Date().getTime() - new Date(iso).getTime()) / 36e5);
}

export default async function AdminHome() {
  if (!(await isAdmin())) redirect("/admin/login");
  const orders = (await listOrders()).filter((o) => o.status !== "awaiting_payment" && o.status !== "preview");
  const p = liveProviders();
  const ageH = (iso: string) => hoursSince(iso);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <h1 className="text-2xl font-bold">QA queue</h1>
      <p className="mt-1 text-xs text-slate-500">Data sources: flights {p.flights} · hotels {p.hotels} · transfers {p.transfers} · activities {p.activities}</p>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-mist text-left"><tr><th className="p-3">Order</th><th className="p-3">Trip</th><th className="p-3">Tier</th><th className="p-3">Fee</th><th className="p-3">Age</th><th className="p-3">Status</th></tr></thead>
          <tbody>
            {orders.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No paid orders yet.</td></tr>}
            {orders.map((o) => (
              <tr key={o.id} className="border-t">
                <td className="p-3"><Link className="font-mono text-brand underline" href={`/admin/orders/${o.id}`}>{o.id}</Link></td>
                <td className="p-3">{tripTitle(o.check)} · {o.check.days}d · {o.check.cabin} · cap {fmt(o.check.budget, o.check.currency)}</td>
                <td className="p-3">{o.tier}</td>
                <td className="p-3">{o.fee ? fmt(o.fee.amount, o.fee.currency) : "-"}</td>
                <td className={`p-3 ${ageH(o.createdAt) >= 20 && o.status !== "published" ? "font-bold text-rose-700" : ""}`}>{ageH(o.createdAt)}h</td>
                <td className="p-3"><span className={`rounded px-2 py-0.5 text-xs ${BADGE[o.status]}`}>{o.status}</span>{o.demoPayment && <span className="ml-1 text-xs text-amber-700">demo</span>}{o.emailRequestedAt && !o.emailSentAt && <span className="ml-1 text-xs text-brand">email requested</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
