import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/orders/[id]/checkout/route";
import { changeSettings, getSettings } from "./settings";
import { getOrder, saveOrder } from "./store";
import type { Order } from "./types";

const details = { email: "ana@example.com", name: "Ana", nationality: "PT", bags: 1, fareFlex: "nonrefundable", maxStops: 2, minLayoverHours: 1.5, neighbourhood: "any", priority: "cabin", country: "PT", phone: "+351910000000" };
const buy = (lang: string) => POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ tier: "assisted", demo: true, agree: true, startNow: true, lang, details }) }), { params: Promise.resolve({ id: "o1" }) });

beforeEach(async () => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-"));
  vi.stubEnv("ALLOW_MOCK_PAYMENTS", "1");
  await saveOrder({ id: "o1", createdAt: new Date().toISOString(), status: "preview", check: { origin: "LIS", destination: "ROM", stops: [{ code: "ROM", nights: 5 }], days: 6, departDate: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), currency: "EUR", budget: 3000, adults: 1 }, options: [{}] } as unknown as Order);
});

it("doesn't sell Assisted Booking until it's switched on in Settings", async () => {
  expect((await getSettings()).sellAssisted).toBe(false);
  const no = await buy("pt");
  expect(no.status).toBe(409);
  expect((await no.json()).error).toMatch(/^A Reserva Assistida não está à venda/);
  expect((await getOrder("o1"))!.status).toBe("preview");
  await changeSettings(() => ({ sellAssisted: true }));
  expect((await buy("pt")).status).toBe(200);
  expect(await getOrder("o1")).toMatchObject({ tier: "assisted", fee: { amount: 79, currency: "EUR" } });
});
