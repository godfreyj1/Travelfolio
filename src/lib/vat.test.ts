import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { confirmPayment, recordPayment, refundPayment } from "./billing";
import { countryOfIp } from "./geo";
import { changeVat, dailySales } from "./invoicing";
import { changeSettings, getSettings } from "./settings";
import { OWNER } from "./staff";
import { getOrder, listOrders, mutateOrders, saveOrder } from "./store";
import type { BlueprintDetails, CustomerPlace, Order, PaymentAttempt } from "./types";
import { checkEuVat, decideVat, DEFAULT_VAT, tidyPlaces, type VatSettings } from "./vat";

const S: VatSettings = { ...DEFAULT_VAT, number: "PT1" };
const from = (country: string, address?: string, ip?: string, card?: string, more: Partial<CustomerPlace> = {}): CustomerPlace =>
  ({ country, business: false, addressCountry: address, ipCountry: ip, cardCountry: card, ...more });
const checked = (status: "valid" | "invalid" | "unknown") => ({ business: true, vatCheck: { number: "DE1", country: "DE", status, at: "" } });

beforeEach(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  process.env.STRIPE_SECRET_KEY = "sk_live_x";
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

type Case = [string, CustomerPlace | undefined, VatSettings, string, number, boolean];
const AUTO = S;
const MANUAL = { ...S, automated: { blueprint: false, assisted: false } };
it.each(([
  ["no VAT number yet", from("ZA", "ZA", "ZA", "ZA"), { ...S, number: "" }, "not_registered", 0, false],
  ["Portugal", from("PT"), S, "portugal", 23, false],
  ["South Africa, two proofs, travelling", from("ZA", "ZA", "PT", "ZA"), S, "outside_eu", 0, false],
  ["South Africa, one proof", from("ZA", "ZA", "PT", "PT"), S, "portugal", 23, true],
  ["South Africa, no proof", from("ZA"), S, "portugal", 23, true],
  ["South Africa, product taxed in Portugal", from("ZA", "ZA", "ZA", "ZA"), { ...S, outsideEu: { blueprint: false, assisted: true } }, "portugal", 23, false],
  ["Australia, two proofs", from("AU", "AU", "AU"), S, "outside_eu", 0, false],
  ["Australia once registered for GST", from("AU", "AU", "AU"), { ...S, countries: [{ country: "AU", rate: 10 }] }, "country", 10, false],
  ["South Africa once registered there", from("ZA", "ZA", "ZA", "ZA"), { ...S, countries: [{ country: "ZA", rate: 15 }] }, "country", 15, false],
  ["German consumer", from("DE", "DE", "DE", "DE"), S, "portugal", 23, false],
  ["German consumer, One Stop Shop, automated product", from("DE", "DE", "DE"), { ...AUTO, countries: [{ country: "DE", rate: 19 }] }, "country", 19, false],
  ["German consumer, One Stop Shop, product with human work", from("DE", "DE", "DE"), { ...MANUAL, countries: [{ country: "DE", rate: 19 }] }, "portugal", 23, false],
  ["German consumer, automated, under the EU limit", from("DE", "DE", "DE"), AUTO, "portugal", 23, false],
  ["German business, valid number", from("DE", "DE", "DE", "DE", checked("valid")), S, "eu_business", 0, false],
  ["German business, VIES down", from("DE", "DE", "DE", "DE", checked("unknown")), S, "portugal", 23, true],
  ["nothing recorded", undefined, S, "portugal", 23, true],
]) as Case[])("%s", (_, place, settings, treatment, rate, review) => {
  expect(decideVat(place, "blueprint", settings)).toMatchObject({ treatment, rate, review });
});

it("looks up internet addresses on this machine", () => {
  expect([countryOfIp("196.25.1.1"), countryOfIp("::ffff:193.136.128.1"), countryOfIp("2001:4200::1"), countryOfIp("local")]).toEqual(["ZA", "PT", "ZA", undefined]);
});

it("never treats an unclear VIES answer as valid", async () => {
  const answer = (body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)));
  answer({ valid: true, name: "Firma", userError: "VALID" });
  expect(await checkEuVat("el 123.456.789", "GR")).toMatchObject({ status: "valid", number: "EL123456789", country: "GR", name: "Firma" });
  answer({ valid: false, userError: "INVALID" });
  expect((await checkEuVat("DE1", "DE")).status).toBe("invalid");
  answer({ valid: false, userError: "MS_UNAVAILABLE" });
  expect((await checkEuVat("DE1", "DE")).status).toBe("unknown");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
  expect((await checkEuVat("DE1", "DE")).status).toBe("unknown");
});

const attempt = (id: string, place: CustomerPlace): PaymentAttempt => ({ ref: `cs_${id}`, processor: "stripe", mode: "live", tier: "blueprint", amount: 490, currency: "ZAR", startedAt: new Date().toISOString(), place });
async function order(id: string, place: CustomerPlace) {
  await saveOrder({ id, createdAt: "2027-01-01T09:00:00Z", status: "awaiting_payment", tier: "blueprint", details: { name: "Thandi", email: "t@example.com" } as BlueprintDetails, attempts: [attempt(id, place)] } as Order);
}
const day = async (d: string) => dailySales(await listOrders(), d, true);

it("takes the address and card country from Stripe, and carries the proof into the export", async () => {
  await changeSettings(() => ({ vat: S }));
  await order("a", from("ZA", undefined, "PT"));
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    payment_status: "paid", client_reference_id: "a", amount_total: 49000, currency: "zar",
    customer_details: { address: { line1: "1 Long St", city: "Cape Town", country: "ZA" } },
    payment_intent: { id: "pi_1", latest_charge: { payment_method_details: { type: "card", card: { country: "ZA" } } } },
  })));
  await confirmPayment("a", "cs_a");
  const o = (await getOrder("a"))!;
  expect(o.payments![0]).toMatchObject({ processorId: "pi_1", place: { address: "1 Long St, Cape Town", ipCountry: "PT" }, vat: { treatment: "outside_eu", rate: 0 } });
  expect(o.attempts![0].place).toBeUndefined();
  expect((await day("2027-01-10")).sales).toMatchObject([{ total: 490, vat: 0, net: 490, vatTreatment: "outside_eu", customerCountry: "ZA", addressCountry: "ZA", cardCountry: "ZA", internetCountry: "PT", vatNeedsChecking: false }]);
});

it("a correction after the day closed leaves that day alone but applies to later refunds", async () => {
  await changeSettings(() => ({ vat: S }));
  const place = from("ZA", "ZA");
  await order("a", place);
  await recordPayment("a", attempt("a", place), {});
  expect((await changeVat("a", "cs_a", "eu_business", "test", "Owner", S)).late).toBe(false);
  await changeVat("a", "cs_a", "portugal", "back again", "Owner", S);
  vi.setSystemTime(new Date("2027-01-11T09:00:00Z"));
  const before = await day("2027-01-10");
  expect(before.sales[0].vatRate).toBe(23);
  expect((await changeVat("a", "cs_a", "outside_eu", "Sent a utility bill", "Owner", (await getSettings()).vat)).late).toBe(true);
  expect(await day("2027-01-10")).toEqual(before);
  await refundPayment("a", "cs_a", 100, "goodwill", OWNER, true);
  expect((await day("2027-01-11")).refunds).toMatchObject([{ total: 100, vat: 0, vatTreatment: "outside_eu" }]);
});

it("deletes location data from unpaid checkouts after a week, and proof after the keeping time", async () => {
  const place = from("ZA", "ZA", "ZA", "ZA");
  await order("unpaid", place);
  await order("paid", place);
  await recordPayment("paid", attempt("paid", place), {});
  const state = async (now: string) => mutateOrders((all) => { tidyPlaces(all, 10, new Date(now)); return [Boolean(all.unpaid.attempts![0].place), Boolean(all.paid.payments![0].place)]; });
  expect(await state("2027-01-15T00:00:00Z")).toEqual([true, true]);
  expect(await state("2027-01-20T00:00:00Z")).toEqual([false, true]);
  expect(await state("2037-12-31T00:00:00Z")).toEqual([false, true]);
  expect(await state("2038-01-01T00:00:00Z")).toEqual([false, false]);
});
