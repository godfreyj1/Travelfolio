import Link from "next/link";
import { requirePage } from "@/lib/admin";
import { readAudit } from "@/lib/audit";
import { dateTime } from "@/lib/dates";

const MAX = 300;

export default async function Activity() {
  await requirePage("manage");
  const entries = await readAudit(MAX);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Activity</h1>
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Order</th></tr></thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan={4} className="text-center text-slate-500">Nothing yet.</td></tr>}
            {entries.map((e, i) => <tr key={i}><td className="whitespace-nowrap">{dateTime(e.at)}</td><td>{e.by}</td><td>{e.action}</td><td>{e.orderId && <Link className="font-mono text-brand underline" href={`/admin/orders/${e.orderId}`}>{e.orderId}</Link>}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">The latest {MAX} entries. The full log is activity.jsonl in the server&apos;s data folder.</p>
    </div>
  );
}

/** Reads per-request data (cookies, log); render on demand. */
export const instant = false;
