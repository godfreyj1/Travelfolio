/** The site's public address, without a slash at the end. Render sets RENDER_EXTERNAL_URL itself. */
export function publicUrl(): string {
  const url = (process.env.PUBLIC_BASE_URL?.trim() || process.env.RENDER_EXTERNAL_URL || "").replace(/\/+$/, "");
  // Stripe refuses return addresses without https://, which is easy to leave out when typing the setting.
  return !url || /^https?:\/\//.test(url) ? url : `https://${url}`;
}

/** Redirect with a relative address, so it stays correct behind nginx (where req.url is http://localhost:3000). */
export const seeOther = (path: string, headers?: HeadersInit) => {
  const h = new Headers(headers);
  h.set("Location", path);
  return new Response(null, { status: 303, headers: h });
};
