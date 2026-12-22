/** Redirect with a relative address, so it stays correct behind nginx (where req.url is http://localhost:3000). */
export const seeOther = (path: string, headers?: HeadersInit) => {
  const h = new Headers(headers);
  h.set("Location", path);
  return new Response(null, { status: 303, headers: h });
};
