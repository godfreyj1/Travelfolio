/** Reads what a visitor sends, up to a limit, so that huge requests can't fill the server's memory. */

/** Null when it is larger than `max` bytes. */
export async function bodyBytes(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(req.headers.get("content-length")) > max) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  if (req.body) {
    const reader = req.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) {
        await reader.cancel().catch(() => {});
        return null;
      }
      parts.push(value);
    }
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
}

/** Null when it is too large. */
export async function bodyText(req: Request, max: number): Promise<string | null> {
  const bytes = await bodyBytes(req, max);
  return bytes && new TextDecoder().decode(bytes);
}

/** Null when it is too large or not JSON. Our own forms send a few kilobytes at most. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- like Request.json(); every route validates it
export async function bodyJson(req: Request, max = 100_000): Promise<any> {
  try {
    return JSON.parse((await bodyText(req, max)) ?? "null");
  } catch {
    return null;
  }
}
