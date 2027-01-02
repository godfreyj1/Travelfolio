import Link from "next/link";
import { redirect } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { currentStaff } from "@/lib/admin";
import { can, ROLES, type Permission } from "@/lib/staff";

export const metadata = { title: "Admin · Travelfolio", robots: { index: false } };

const LINKS: Array<[Permission, string, string]> = [
  ["orders", "/admin", "Overview"], ["orders", "/admin/orders", "Orders"], ["calls", "/admin/calls", "Assisted"], ["billing", "/admin/billing", "Billing"], ["billing", "/admin/invoices", "Invoices"], ["billing", "/admin/flights", "Flights"], ["analytics", "/admin/analytics", "Analytics"],
  ["customers", "/admin/customers", "Customers"], ["manage", "/admin/staff", "Staff"], ["manage", "/admin/settings", "Settings"], ["manage", "/admin/activity", "Activity"],
];

/** Menu around every admin page. Each page also checks access itself. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const who = await currentStaff();
  if (!who) redirect("/admin/login");
  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <AdminNav links={LINKS.filter(([p]) => can(who, p)).map(([, href, name]) => [href, name])} />
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Link href="/admin/account" className="hover:text-brand">{who.name}{who.name === ROLES[who.role].label ? "" : ` · ${ROLES[who.role].label}`}</Link>
          <form method="post" action="/api/admin/logout"><button className="underline hover:text-brand">Sign out</button></form>
        </div>
      </div>
      {children}
    </div>
  );
}

/** Reads per-request data (cookies); render on demand. */
export const instant = false;
