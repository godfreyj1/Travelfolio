import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { recordPayment, refundPayment } from "./billing";
import { rateOn } from "./ecb";
import { readExports } from "./invoicing";
import { allowAgain, readSent, sendAutomatically, sendWaiting } from "./primavera";
import { connectionProblem } from "./primavera-client";
import { DEFAULT_PRIMAVERA, type PrimaveraSettings } from "./primavera-settings";
import { changeSettings, getSettings } from "./settings";
import { OWNER } from "./staff";
import { getOrder, saveOrder } from "./store";
import type { BlueprintDetails, Currency, Order, PaymentMode } from "./types";

const P: PrimaveraSettings = { ...DEFAULT_PRIMAVERA, on: true, from: "2027-01-01", series: "2027", customer: "VD", blueprint: "BP", assisted: "AB", vatCodes: { portugal: "23", outside_eu: "00" } };
const ECB = `<Cube><Cube time='2027-01-11'><Cube currency='ZAR' rate='21'/></Cube><Cube time="2027-01-08"><Cube currency="USD" rate="1.1"/><Cube currency="ZAR" rate="20"/></Cube></Cube>`;

/** A stand-in for Primavera's Web API. `answer` decides what creating a document returns. */
let docs: Array<Record<string, unknown>>;
let companies: string[];
let answer: (d: Record<string, unknown>, n: number) => Response | Promise<Response>;
const made = (d: Record<string, unknown>, n: number, total?: number) => Response.json({ Version: "2", StatusCode: 200, ErrorMessage: "", Results: { Docs: { Tipodoc: d.Tipodoc, Serie: d.Serie, NumDoc: n, TotalDocumento: total } } });

const setup = (p: Partial<PrimaveraSettings> = {}) => changeSettings((s) => ({ vat: { ...s.vat, number: "PT1" }, primavera: { ...P, ...p } }));
async function sale(id: string, currency: Currency = "EUR", mode: PaymentMode = "live") {
  await saveOrder({ id, createdAt: "2027-01-01T09:00:00Z", status: "awaiting_payment", tier: "blueprint", details: { name: "Thandi", email: `${id}@example.com` } as BlueprintDetails } as Order);
  await recordPayment(id, { ref: `ref_${id}`, processor: "stripe", mode, tier: "blueprint", amount: currency === "EUR" ? 49 : 490, currency, startedAt: "2027-01-10T10:00:00Z" }, {});
  return (await getOrder(id))!.payments![0].receiptNo;
}

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  Object.assign(process.env, { PRIMAVERA_URL: "https://erp.example/WebApi/", PRIMAVERA_USERNAME: "u", PRIMAVERA_PASSWORD: "p", PRIMAVERA_COMPANY: "REAL", PRIMAVERA_TEST_COMPANY: "TRIAL", PRIMAVERA_SALES_PATH: "Vendas/Docs/X" });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-10T12:00:00Z")); // a Sunday
  docs = []; companies = []; answer = (d, n) => made(d, n);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("ecb.europa.eu")) return new Response(ECB);
    if (url === "https://erp.example/WebApi/token") { companies.push((init!.body as URLSearchParams).get("company")!); return Response.json({ access_token: "t" }); }
    if (url.endsWith("/Base/Logout")) return new Response("");
    expect(url).toBe("https://erp.example/WebApi/Vendas/Docs/X");
    const d = JSON.parse(String(init!.body));
    docs.push(d);
    return answer(d, docs.length);
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const nextDay = () => vi.setSystemTime(new Date("2027-01-11T06:00:00Z"));

it("invoices a finished day once and keeps the number", async () => {
  await setup();
  const id = await sale("a");
  expect(await sendWaiting(true)).toEqual({ sent: 0, problems: 0 }); // the day isn't over
  nextDay();
  expect(await sendWaiting(true)).toEqual({ sent: 1, problems: 0 });
  await sendAutomatically();
  expect(docs).toMatchObject([{ Tipodoc: "FR", Serie: "2027", Entidade: "VD", Nome: "Thandi", Referencia: id, Linhas: [{ Artigo: "BP", PrecUnit: 39.837398, CodIva: "23", TaxaIva: 23 }] }]);
  expect(docs[0]).not.toHaveProperty("Cambio");
  expect((await getOrder("a"))!.payments![0].invoiceNo).toBe("FR 2027/1");
  expect(await readExports()).toMatchObject({ "2027-01-10": { by: "Primavera" } });
  expect(companies).toEqual(["REAL"]);
});

it("two runs at the same time don't make two invoices", async () => {
  await setup();
  await sale("a");
  nextDay();
  await Promise.all([sendWaiting(true), sendWaiting(true)]);
  expect(docs).toHaveLength(1);
});

it.each([
  ["a lost connection", () => { throw new TypeError("fetch failed"); }],
  ["a server error", () => new Response("oops", { status: 500 })],
  ["an answer without a number", () => Response.json({ Results: {} })],
])("after %s it waits for a person instead of sending again", async (_, bad) => {
  await setup();
  const id = await sale("a");
  nextDay();
  answer = bad;
  expect(await sendWaiting(true)).toEqual({ sent: 0, problems: 1 });
  answer = (d, n) => made(d, n);
  await sendWaiting(true);
  expect(docs).toHaveLength(1);
  expect((await readSent())[id].state).toBe("check");
  expect(await readExports()).toEqual({});
  await allowAgain(id);
  expect((await sendWaiting(true)).sent).toBe(1);
});

it("tries a refused document again and carries on with the others", async () => {
  await setup();
  const a = await sale("a");
  await sale("b");
  nextDay();
  answer = (d, n) => (d.Referencia === a ? Response.json({ ErrorMessage: "Artigo inexistente" }, { status: 400 }) : made(d, n));
  expect(await sendWaiting(true)).toEqual({ sent: 1, problems: 1 });
  expect((await readSent())[a]).toMatchObject({ state: "refused", note: "Artigo inexistente" });
  answer = (d, n) => made(d, n);
  expect((await sendWaiting(true)).sent).toBe(1);
});

it("switches itself off when Primavera's total differs from what was paid", async () => {
  await setup();
  await sale("a");
  await sale("b");
  nextDay();
  answer = (d, n) => made(d, n, 48.99);
  expect(await sendWaiting(true)).toEqual({ sent: 1, problems: 1 });
  expect((await getSettings()).primavera.on).toBe(false);
});

it("holds rand sales until the rate's direction is known, then uses the bank's last rate", async () => {
  await setup();
  const id = await sale("a", "ZAR");
  nextDay();
  expect(await sendWaiting(true)).toEqual({ sent: 0, problems: 1 });
  expect((await readSent())[id].note).toMatch("Sales in other currencies wait");
  await setup({ rand: "euro_per_rand" });
  expect((await sendWaiting(true)).sent).toBe(1);
  expect(docs[0]).toMatchObject({ Moeda: "ZAR", Cambio: 0.05 });
  expect(docs[0].Observacoes).toContain("1 EUR = 20 ZAR (BCE 2027-01-08). Valor tributável 19.92 EUR, IVA 4.58 EUR");
});

it("makes a credit note that points to its invoice", async () => {
  await setup();
  await sale("a");
  await refundPayment("a", "ref_a", 24.5, "goodwill", OWNER, true);
  nextDay();
  expect((await sendWaiting(true)).sent).toBe(2);
  expect(docs[1]).toMatchObject({ Tipodoc: "NC", RefTipoDocOrig: "FR", RefSerieDocOrig: "2027", RefDocOrig: "1", MotivoEmissao: "goodwill" });
  expect((await getOrder("a"))!.refunds![0].creditNoteNo).toBe("NC 2027/2");
});

it("sends test payments to the test company only, one at a time, even while switched off", async () => {
  await setup({ on: false });
  await sale("a", "EUR", "test");
  await sale("b", "EUR", "test");
  await sale("c");
  nextDay();
  await sendAutomatically();
  await expect(sendWaiting(true)).rejects.toThrow("switched off");
  expect((await sendWaiting(false)).sent).toBe(1);
  expect(companies).toEqual(["TRIAL"]);
  expect((await getOrder("a"))!.payments![0].invoiceNo).toBe("TEST FR 2027/1");
});

it("needs https, and different companies for real and test", () => {
  expect(connectionProblem(true)).toBeNull();
  process.env.PRIMAVERA_URL = "http://erp.example/WebApi";
  expect(connectionProblem(true)).toMatch("https");
  process.env.PRIMAVERA_URL = "http://localhost:2018/WebApi";
  expect(connectionProblem(true)).toBeNull();
  process.env.PRIMAVERA_TEST_COMPANY = "real";
  expect(connectionProblem(true)).toMatch("different");
});

it("refuses an exchange rate that is too old", () => {
  expect(rateOn(ECB, "ZAR", "2027-01-11").perEuro).toBe(21);
  expect(() => rateOn(ECB, "ZAR", "2027-02-01")).toThrow("no ZAR rate");
  expect(() => rateOn(ECB, "ZAR", "2027-01-01")).toThrow("no ZAR rate");
});
