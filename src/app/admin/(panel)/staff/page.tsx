import { createStaff, editStaff } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requirePage } from "@/lib/admin";
import { dateTime } from "@/lib/dates";
import { listStaff, MIN_PASSWORD, ROLES, type Role } from "@/lib/staff";

const RoleSelect = ({ id, value }: { id: string; value: Role }) => (
  <select id={id} name="role" defaultValue={value} className="input">{(Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}</select>
);

export default async function StaffPage() {
  const who = await requirePage("manage");
  const staff = await listStaff();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Staff</h1>
      <ul className="space-y-1 text-sm text-slate-700">{Object.values(ROLES).map((r) => <li key={r.label}><b>{r.label}:</b> {r.what}.</li>)}</ul>
      <section className="card">
        <h2 className="mb-3 font-semibold">Add someone</h2>
        <ActionForm action={createStaff} submit="Add" clear className="grid items-end gap-3 md:grid-cols-2">
          <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" className="input" autoComplete="off" required /></div>
          <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="off" required /></div>
          <div><label className="label" htmlFor="role">Role</label><RoleSelect id="role" value="researcher" /></div>
          <div><label className="label" htmlFor="password">First password ({MIN_PASSWORD}+ characters)</label><input id="password" name="password" type="password" className="input" autoComplete="new-password" minLength={MIN_PASSWORD} required /></div>
        </ActionForm>
      </section>
      {staff.map((s) => (
        <section key={s.id} className="card">
          <h2 className="font-semibold">{s.name} {!s.active && <span className="text-sm font-normal text-rose-700">(switched off)</span>}</h2>
          <p className="mb-3 text-sm text-slate-600">{s.email} · {ROLES[s.role].label} · {s.lastLoginAt ? `last signed in ${dateTime(s.lastLoginAt)}` : "never signed in"}</p>
          {s.id !== who.id && (
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-brand">Change access</summary>
              <ActionForm action={editStaff} hidden={{ id: s.id }} submit="Save" variant="btn-ghost" className="mt-3 grid items-end gap-3 md:grid-cols-4">
                <div><label className="label" htmlFor={`r-${s.id}`}>Role</label><RoleSelect id={`r-${s.id}`} value={s.role} /></div>
                <div><label className="label" htmlFor={`a-${s.id}`}>Can sign in</label><select id={`a-${s.id}`} name="active" defaultValue={s.active ? "yes" : "no"} className="input"><option value="yes">Yes</option><option value="no">No</option></select></div>
                <div><label className="label" htmlFor={`p-${s.id}`}>New password (optional)</label><input id={`p-${s.id}`} name="password" type="password" className="input" autoComplete="new-password" minLength={MIN_PASSWORD} /></div>
              </ActionForm>
            </details>
          )}
        </section>
      ))}
      <p className="text-xs text-slate-500">Switching someone off or changing their password signs them out straight away. The owner password (ADMIN_PASSWORD on the server) always works.</p>
    </div>
  );
}

/** Reads per-request data (cookies, staff); render on demand. */
export const instant = false;
