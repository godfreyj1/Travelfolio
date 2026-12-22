import { z } from "zod";
import { audit } from "@/lib/audit";
import { requestInvoice, type RequestOutcome } from "@/lib/invoicing";
import { allow, clientIp } from "@/lib/ratelimit";

const line = (what: string, max: number, min = 1) => z.string(what).trim().min(min, what).max(max, `${what} (up to ${max} characters)`);
const Schema = z.object({
  ref: line("Enter your booking reference", 40),
  email: z.string().trim().email("Enter the email address you booked with"),
  name: line("Enter the name for the invoice", 120),
  taxNumber: line("Tax number", 30, 0),
  address: line("Enter the billing address", 300),
  country: line("Enter the country", 60),
  note: line("Note", 500, 0),
});

const ANSWER: Record<Exclude<RequestOutcome, "ok">, [number, string]> = {
  not_found: [404, "We couldn't find a paid booking with that reference and email address. Check both and try again."],
  refunded: [409, "This booking was refunded in full, so there is nothing to invoice."],
  in_progress: [409, "Your invoice is already being prepared. We'll email it to you."],
  issued: [409, "An invoice has already been issued for this booking. Check your email, or contact us if you can't find it."],
};

export async function POST(req: Request) {
  if (!allow(`invoice:${clientIp(req)}`, 10, 15 * 60_000)) return Response.json({ error: "Too many tries. Wait 15 minutes and try again." }, { status: 429 });
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the form." }, { status: 400 });
  const { ref, email, ...details } = parsed.data;
  const { outcome, orderId } = await requestInvoice(ref, email, details);
  if (outcome !== "ok") return Response.json({ error: ANSWER[outcome][1] }, { status: ANSWER[outcome][0] });
  await audit("system", "Customer asked for an invoice", orderId);
  return Response.json({ ok: true });
}
