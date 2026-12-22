import Link from "next/link";
import { requirePage } from "@/lib/admin";
import { fmtExact } from "@/lib/currency";
import { listCustomers } from "@/lib/customers";
import { dateTime } from "@/lib/dates";

const MAX = 200;

export default async function Customers(props: PageProps<"/admin/customers">) {
  await requirePage("customers");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const all = (await listCustomers()).filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Customers</h1>
      {sp.erased && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Personal details erased. Payment records were kept for tax.</p>}
      <form className="flex gap-3"><input aria-label="Search customers" name="q" defaultValue={q} className="input max-w-sm" placeholder="Name or email" /><button className="btn">Search</button></form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th className="num">Orders</th><th className="num">Paid (real money)</th><th>Last order</th></tr></thead>
          <tbody>
            {all.length === 0 && <tr><td colSpan={5} className="text-center text-slate-500">No customers yet. People appear here once they fill in their details at checkout.</td></tr>}
            {all.slice(0, MAX).map((c) => (
              <tr key={c.id}>
                <td><Link className="text-brand underline" href={`/admin/customers/${c.id}`}>{c.name}</Link></td><td>{c.email}</td><td className="num">{c.orders.length}</td>
                <td className="num">{(["ZAR", "EUR"] as const).filter((k) => c.paid[k]).map((k) => fmtExact(c.paid[k], k)).join(" + ") || "-"}</td>
                <td className="whitespace-nowrap">{dateTime(c.orders[0].createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {all.length > MAX && <p className="text-sm text-slate-600">Showing the latest {MAX} of {all.length}. Search to find others.</p>}
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
