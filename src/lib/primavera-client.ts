/**
 * Talks to the Web API of Cegid Primavera V10 / Evolution.
 * Sign-in, addresses and the answer's shape follow Cegid's developer pages; field
 * names follow the VndBEDocumentoVenda class. Nothing here has met a real
 * Primavera yet: docs/PRIMAVERA.md lists what to confirm first.
 */
import { randomUUID } from "crypto";

const env = (k: string) => (process.env[k] ?? "").trim();
const KEYS = ["PRIMAVERA_URL", "PRIMAVERA_USERNAME", "PRIMAVERA_PASSWORD", "PRIMAVERA_SALES_PATH"] as const;

/** What stops us from connecting, or null. Sales go to PRIMAVERA_COMPANY, test payments only ever to PRIMAVERA_TEST_COMPANY. */
export function connectionProblem(live: boolean): string | null {
  const company = live ? "PRIMAVERA_COMPANY" : "PRIMAVERA_TEST_COMPANY";
  const missing = [...KEYS, company].filter((k) => !env(k));
  if (missing.length) return `Not set on the server: ${missing.join(", ")}.`;
  if (env("PRIMAVERA_COMPANY").toUpperCase() === env("PRIMAVERA_TEST_COMPANY").toUpperCase()) return "PRIMAVERA_COMPANY and PRIMAVERA_TEST_COMPANY must be different companies.";
  const url = URL.canParse(env("PRIMAVERA_URL")) ? new URL(env("PRIMAVERA_URL")) : null;
  const local = url && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!url || !(url.protocol === "https:" || (local && url.protocol === "http:"))) return "PRIMAVERA_URL must start with https://, because it carries a password and customer details.";
  return null;
}

/** Primavera said no, so nothing was created. Any other error leaves that open. */
export class Refused extends Error {}

export interface Created { type: string; series: string; number: number; total?: number }
export interface Session { create(document: Record<string, unknown>): Promise<Created>; close(): Promise<void> }

const address = (path: string) => `${env("PRIMAVERA_URL").replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
const call = (path: string, init: RequestInit) => fetch(address(path), { ...init, method: "POST", redirect: "error", signal: AbortSignal.timeout(60_000) });

export async function connect(live: boolean): Promise<Session> {
  const problem = connectionProblem(live);
  if (problem) throw new Error(problem);
  const res = await call("token", {
    body: new URLSearchParams({
      username: env("PRIMAVERA_USERNAME"), password: env("PRIMAVERA_PASSWORD"), company: env(live ? "PRIMAVERA_COMPANY" : "PRIMAVERA_TEST_COMPANY"),
      instance: env("PRIMAVERA_INSTANCE") || "Default", line: env("PRIMAVERA_LINE") || "evolution", grant_type: "password", sessionkey: randomUUID(),
    }),
  }).catch(() => { throw new Error("Primavera didn't answer. Check that its server is on and reachable from this site."); });
  const token = ((await res.json().catch(() => null)) as { access_token?: unknown } | null)?.access_token;
  if (!res.ok || typeof token !== "string") throw new Error(`Primavera didn't accept the sign-in (${res.status}).`);
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" };
  return {
    async create(document) {
      const answer = await call(env("PRIMAVERA_SALES_PATH"), { headers, body: JSON.stringify(document) });
      const body = await answer.json().catch(() => null);
      const said = String(body?.ErrorMessage || body?.Message || "").replace(/\s+/g, " ").slice(0, 300);
      if (answer.status >= 400 && answer.status < 500 && answer.status !== 408) throw new Refused(said || `Primavera refused it (${answer.status}).`);
      if (!answer.ok || said) throw new Error(said || `Primavera answered with an error (${answer.status}).`);
      const created = findDocument(body);
      if (!created) throw new Error("Primavera answered without a document number.");
      return created;
    },
    // Frees the session on Primavera's side; tokens that only expire keep it open.
    close: () => call("Base/Logout", { headers }).then(() => undefined, () => undefined),
  };
}

/** Version 2 wraps the document in Results, version 1 may return it bare. */
export function findDocument(body: unknown): Created | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const get = (name: string) => Object.entries(b).find(([k]) => k.toLowerCase() === name)?.[1];
  const type = get("tipodoc"), series = get("serie"), number = Number(get("numdoc"));
  if (typeof type === "string" && type && typeof series === "string" && series && Number.isInteger(number) && number > 0) {
    const total = get("totaldocumento");
    return { type, series, number, total: typeof total === "number" ? total : undefined };
  }
  for (const v of Object.values(b)) {
    const found = findDocument(v);
    if (found) return found;
  }
  return null;
}
