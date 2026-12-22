import Link from "next/link";
import { notFound } from "next/navigation";
import { eraseCustomerData } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { StatusBadge } from "@/components/admin/Badges";
import { requirePage } from "@/lib/admin";
import { fmtExact } from "@/lib/currency";
import { listCustomers } from "@/lib/customers";
import { dateTime } from "@/lib/dates";
import { can } from "@/lib/staff";
import { tripTitle } from "@/lib/trip";

export default async function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  const who = await requirePage("customers");
  const { id } = await props.params;
  const c = (await listCustomers()).find((x) => x.id === id);
  if (!c) notFound();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{c.name}</h1>
        <p className="mt-1 text-sm text-slate-600"><a className="text-brand underline" href={`mailto:${c.email}`}>{c.email}</a> · passport: {c.nationality || "not given"}</p>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Trip</th><th>Fee</th><th>Created</th><th>Status</th></tr></thead>
          <tbody>{c.orders.map((o) => <tr key={o.id}><td><Link className="font-mono text-brand underline" href={`/admin/orders/${o.id}`}>{o.id}</Link></td><td>{tripTitle(o.check)}</td><td>{o.fee ? fmtExact(o.fee.amount, o.fee.currency) : "-"}</td><td className="whitespace-nowrap">{dateTime(o.createdAt)}</td><td><StatusBadge status={o.status} /></td></tr>)}</tbody>
        </table>
      </div>
      {can(who, "manage") && (
        <section className="card space-y-4 text-sm">
          <h2 className="text-lg font-bold">Privacy requests</h2>
          <p>If the customer asks for a copy of their data: <a className="font-semibold text-brand underline" href={`/api/admin/export/customer?id=${c.id}`}>download everything we hold (JSON)</a>.</p>
          <details>
            <summary className="cursor-pointer font-semibold text-rose-700">Erase their personal details</summary>
            <p className="my-3">Removes their email, nationality, notes and name from {c.orders.length} order{c.orders.length > 1 ? "s" : ""}. This can&apos;t be undone. Payment records keep the name and amounts, because receipts usually have to be kept for tax. Backups, and the payment company, hold their own copies.</p>
            <ActionForm action={eraseCustomerData} hidden={{ customerId: c.id }} submit="Erase" variant="btn-danger">
              <div><label className="label" htmlFor="confirm">Type ERASE to confirm</label><input id="confirm" name="confirm" className="input max-w-xs" autoComplete="off" required /></div>
            </ActionForm>
          </details>
        </section>
      )}
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
