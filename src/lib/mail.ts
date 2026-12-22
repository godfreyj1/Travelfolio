/**
 * Sends email through the mailbox set in MAIL_HOST, MAIL_USER and MAIL_PASSWORD (Xneelo: docs/EMAIL.md).
 * Without them nothing is sent, and the site keeps working.
 */
import nodemailer from "nodemailer";
import type { Block } from "@/content/legal/types";
import { publicUrl } from "./http";
import { href, HTML_LANG, type Lang } from "./i18n";

const env = (k: string) => process.env[k]?.trim() ?? "";

/** What's missing, for the owner, or null when email can be sent. */
export function mailProblem(): string | null {
  const missing = ["MAIL_HOST", "MAIL_USER", "MAIL_PASSWORD"].filter((k) => !env(k));
  if (missing.length) return `${missing.join(", ")} ${missing.length > 1 ? "aren't" : "isn't"} set`;
  if (!publicUrl()) return "PUBLIC_BASE_URL isn't set, so links in emails wouldn't work";
  return null;
}

/** For text typed by customers, so it can't turn into a link or bold text. */
export const plainText = (s: string) => s.replace(/[[\]()*\r\n]+/g, " ").trim();

const full = (to: string, lang: Lang) => (to.startsWith("/") ? publicUrl() + href(lang, to) : to);
const PARTS = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/;
const LINK = /^\[([^\]]+)\]\(([^)]+)\)$/;
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function inline(text: string, lang: Lang, html: boolean): string {
  return text.split(PARTS).map((p) => {
    if (p.startsWith("**")) return html ? `<strong>${escape(p.slice(2, -2))}</strong>` : p.slice(2, -2);
    const link = LINK.exec(p);
    if (!link) return html ? escape(p) : p;
    const to = full(link[2], lang);
    if (html) return `<a href="${escape(to)}">${escape(link[1])}</a>`;
    return to === `mailto:${link[1]}` ? link[1] : `${link[1]} (${to})`;
  }).join("");
}

export function renderText(blocks: Block[], lang: Lang): string {
  return blocks.map((b) => {
    if (typeof b === "string") return inline(b, lang, false);
    const items = "list" in b ? b.list : b.rows.map((r) => r.join(" | "));
    return items.map((i) => `- ${inline(i, lang, false)}`).join("\n");
  }).join("\n\n");
}

export function renderHtml(blocks: Block[], lang: Lang): string {
  const body = blocks.map((b) => {
    if (typeof b === "string") return `<p>${inline(b, lang, true)}</p>`;
    const items = "list" in b ? b.list : b.rows.map((r) => r.join(" | "));
    return `<ul>${items.map((i) => `<li>${inline(i, lang, true)}</li>`).join("")}</ul>`;
  }).join("\n");
  return `<!DOCTYPE html><html lang="${HTML_LANG[lang]}"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0b1b3a;max-width:640px;margin:0 auto;padding:16px">${body}</body></html>`;
}

export interface Mail { subject: string; blocks: Block[] }

/** Throws when the mail server doesn't accept the message. */
export async function sendMail(to: string, { subject, blocks }: Mail, lang: Lang): Promise<void> {
  const problem = mailProblem();
  if (problem) throw new Error(problem);
  const port = Number(env("MAIL_PORT")) || 465;
  const transport = nodemailer.createTransport({
    host: env("MAIL_HOST"), port, secure: port === 465,
    requireTLS: true, // never send the password or customer details unencrypted
    auth: { user: env("MAIL_USER"), pass: env("MAIL_PASSWORD") },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  await transport.sendMail({
    from: { name: "Travelfolio", address: env("MAIL_FROM") || env("MAIL_USER") },
    to: { name: "", address: to }, subject, text: renderText(blocks, lang), html: renderHtml(blocks, lang),
  });
}
