export default async function AdminLogin(props: PageProps<"/admin/login">) {
  const sp = await props.searchParams;
  return (
    <div className="mx-auto max-w-sm px-5 py-16">
      <h1 className="mb-4 text-2xl font-bold">Researcher login</h1>
      <form method="post" action="/api/admin/login" className="card space-y-3">
        <label className="label" htmlFor="pw">Password</label>
        <input id="pw" name="password" type="password" className="input" required />
        {sp.error && <p className="text-sm text-rose-700">Wrong password, or ADMIN_PASSWORD is not set.</p>}
        <button className="btn w-full">Sign in</button>
      </form>
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
