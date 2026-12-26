import { z } from "zod";
import { audit } from "@/lib/audit";
import { bodyJson } from "@/lib/body";
import { apiAllowed, saveNumbers } from "@/lib/invoicing";
import { allow, visitorKey } from "@/lib/ratelimit";

const Schema = z.object({ items: z.array(z.object({ id: z.string().min(1).max(80), number: z.string().trim().min(1).max(60) })).min(1).max(1000) });

/** Saves the invoice and credit note numbers that the invoicing system gave to each sale and refund. */
export async function POST(req: Request) {
  if (!apiAllowed(req)) {
    return allow(`api:${visitorKey(req)}`, 20, 15 * 60_000) ? Response.json({ error: "Missing or wrong API key" }, { status: 401 }) : Response.json({ error: "Too many tries" }, { status: 429 });
  }
  const parsed = Schema.safeParse(await bodyJson(req, 500_000));
  if (!parsed.success) return Response.json({ error: 'Send {"items": [{"id": "...", "number": "..."}]}, up to 1000 at a time' }, { status: 400 });
  const results = await saveNumbers(parsed.data.items);
  const saved = results.filter((r) => !r.error).length;
  if (saved) await audit("system", `Invoicing connection saved ${saved} number${saved === 1 ? "" : "s"}`);
  return Response.json({ saved, errors: results.filter((r) => r.error).map(({ id, error }) => ({ id, error })) });
}
