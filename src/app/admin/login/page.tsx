export default async function AdminLogin(props: PageProps<"/admin/login">) {
  const sp = await props.searchParams;
  return (
    <div className="mx-auto max-w-sm px-5 py-16">
      <h1 className="mb-4 text-2xl font-bold">Staff sign-in</h1>
      {sp.changed && <p className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Password changed. Sign in with the new one.</p>}
      <form method="post" action="/api/admin/login" className="card space-y-3">
        <div>
          <label className="label" htmlFor="em">Email</label>
          <input id="em" name="email" type="email" autoComplete="username" className="input" />
          <p className="mt-1 text-xs text-slate-500">Leave this empty to use the owner password.</p>
        </div>
        <div>
          <label className="label" htmlFor="pw">Password</label>
          <input id="pw" name="password" type="password" autoComplete="current-password" className="input" required />
        </div>
        {sp.error === "wait" && <p className="text-sm text-rose-700">Too many attempts. Wait 15 minutes and try again.</p>}
        {sp.error === "1" && <p className="text-sm text-rose-700">That email and password don&apos;t match an active account. To use the owner password, leave the email empty.</p>}
        {sp.error === "owner" && <p className="text-sm text-rose-700">That isn&apos;t the owner password this site is using. Compare it with ADMIN_PASSWORD in the server&apos;s settings, including capital letters.</p>}
        {sp.error === "unset" && <p className="text-sm text-rose-700">This site has no owner password yet. Set ADMIN_PASSWORD in the server&apos;s settings and restart the site.</p>}
        {sp.error === "place" && <p className="text-sm text-rose-700">Call centre accounts only work from the call centre&apos;s own network.</p>}
        <button className="btn w-full">Sign in</button>
      </form>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
