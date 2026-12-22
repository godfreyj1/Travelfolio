import { changeMyPassword } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requirePage } from "@/lib/admin";
import { MIN_PASSWORD, OWNER, ROLES } from "@/lib/staff";

export default async function Account() {
  const who = await requirePage("orders");
  return (
    <div className="max-w-md space-y-5">
      <h1 className="text-2xl font-bold">{who.name}</h1>
      <p className="text-sm text-slate-600">{ROLES[who.role].label}: {ROLES[who.role].what}.</p>
      {who.id === OWNER.id ? <p className="card text-sm">You signed in with the owner password. To change it, edit ADMIN_PASSWORD in <code>.env.local</code> on the server and restart the site. That signs out everyone using it.</p> : (
        <section className="card">
          <h2 className="mb-3 font-semibold">Change your password</h2>
          <ActionForm action={changeMyPassword} submit="Change password">
            <div><label className="label" htmlFor="current">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" className="input" required /></div>
            <div><label className="label" htmlFor="password">New password ({MIN_PASSWORD}+ characters)</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} className="input" required /></div>
          </ActionForm>
        </section>
      )}
    </div>
  );
}

/** Reads per-request data (cookies); render on demand. */
export const instant = false;
