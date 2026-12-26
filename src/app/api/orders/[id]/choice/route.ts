import { after } from "next/server";
import { sayer } from "@/i18n/stored";
import { bodyJson } from "@/lib/body";
import { answerTradeoff } from "@/lib/deliver";
import { asLang } from "@/lib/i18n";
import { sendCancelNotice } from "@/lib/order-mail";

/** The customer accepts or declines the closest plan before seeing its airlines, hotels and links. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/choice">) {
  const { id } = await ctx.params;
  const body = await bodyJson(req);
  if (typeof body?.accept !== "boolean" || typeof body?.offeredAt !== "string") return Response.json({ error: "Invalid input" }, { status: 400 });
  if (!(await answerTradeoff(id, body.offeredAt, body.accept))) return Response.json({ error: sayer(asLang(body.lang))("This plan has changed or was already answered. Refresh the page.") }, { status: 409 });
  if (!body.accept) after(() => sendCancelNotice(id));
  return Response.json({ ok: true });
}
