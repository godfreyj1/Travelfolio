import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { analyse } from "./analytics";
import { bodyJson } from "./body";
import { eurTo, setBankRates } from "./currency";
import { refreshRates } from "./ecb";
import { wishNotes } from "./insights";
import { defaultDetails, resumeDrafts } from "./pipeline";
import { plansOk } from "./plan-edits";
import { visitorKey } from "./ratelimit";
import { budgetCheck, solve } from "./solver";
import { createSession, endSession, readSession } from "./staff";
import { getOrder, saveOrder } from "./store";
import { countVisit, readTraffic } from "./traffic";
import { addDays, normalizeCheck } from "./trip";
import type { BudgetCheckInput, Order } from "./types";
import { DATE_RANGE, dateOutOfRange, parseCheck } from "./validate";
import { sayer } from "@/i18n/stored";

const today = new Date().toISOString().slice(0, 10);
const trip = (o: object = {}) => ({ origin: "LIS", destination: "PAR", departDate: addDays(today, 90), days: 6, cabin: "economy", adults: 2, rooms: 1, budget: 6000, currency: "EUR", ...o });
const checkOf = (o: object = {}) => {
  const r = parseCheck(trip(o));
  if ("error" in r) throw new Error(r.error);
  return r.check;
};

beforeAll(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "tf-security-"));
  process.env.ADMIN_PASSWORD = "a long test password";
});
afterEach(() => { setBankRates({}); vi.unstubAllGlobals(); });

describe("requests from outside", () => {
  it("turns away bodies that are too large, also when they don't say how large they are", async () => {
    const send = (body: BodyInit, more: object = {}) => bodyJson(new Request("http://x", { method: "POST", body, ...more }), 100);
    expect(await send('{"a":1}')).toEqual({ a: 1 });
    expect(await send("{")).toBeNull();
    expect(await send(JSON.stringify("a".repeat(200)))).toBeNull();
    const stream = new ReadableStream({ start(c) { for (let i = 0; i < 50; i++) c.enqueue(new TextEncoder().encode("1111111111")); c.close(); } });
    expect(await send(stream, { duplex: "half" })).toBeNull();
  });
  it("counts one IPv6 connection as one visitor", () => {
    const key = (ip: string) => visitorKey(new Request("http://x", { headers: { "x-forwarded-for": ip } }));
    expect(key("2001:db8:1:2:aaaa::1")).toBe(key("2001:0db8:0001:0002:bbbb:1:2:3"));
    expect(key("2001:db8:1:3::1")).not.toBe(key("2001:db8:1:2::1"));
    expect(key("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect([key("1.2.3.4"), key("::ffff:1.2.3.4")]).toEqual(["1.2.3.4", "::ffff:1.2.3.4"]);
  });
  it("sends security headers with every page", async () => {
    const all = (await nextConfig.headers!()).find((h) => h.source === "/:path*" && !h.has)!;
    expect(all.headers.map((h) => h.key)).toEqual(expect.arrayContaining(["X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy"]));
    expect(nextConfig.poweredByHeader).toBe(false);
  });
  it("can't be fed a source name that breaks the visitor figures", async () => {
    await countVisit({ source: "constructor" });
    await countVisit({ source: "constructor" });
    const traffic = await readTraffic();
    const day = Object.keys(traffic)[0];
    expect(traffic[day].visits).toEqual({ constructor: 2 });
    // Also when a broken value was stored before.
    traffic[day].visits = { constructor: "function Object() { [native code] }1" as unknown as number, meta: 3 };
    const a = analyse([], traffic, [], { from: day, to: day }, true);
    expect(a.funnel[0]).toEqual(["Visits", 3]);
  });
});

describe("signing out", () => {
  it("ends that session on the server and leaves the others alone", async () => {
    const [one, two] = [await createSession("owner"), await new Promise((r) => setTimeout(r, 5)).then(() => createSession("owner"))];
    await endSession("nonsense");
    await endSession(one);
    expect(await readSession(one)).toBeNull();
    expect(await readSession(two)).toMatchObject({ id: "owner" });
  });
});

describe("trips that can't be planned", () => {
  it("refuses days that don't exist, have passed or are too far away", () => {
    const now = new Date("2026-12-26T12:00:00Z");
    expect(["2026-12-24", "2026-12-25", "2028-12-01", "2029-03-01"].map((d) => dateOutOfRange(d, now))).toEqual([true, false, false, true]);
    expect(parseCheck(trip({ departDate: addDays(today, -5) }))).toEqual({ error: DATE_RANGE });
    for (const departDate of ["2027-02-30", "2027-99-99"]) expect(parseCheck(trip({ departDate }))).toEqual({ error: "departDate: Choose a valid date" });
  });
  it("doesn't call a trip possible when the flights land after the stay", async () => {
    const r = await budgetCheck(checkOf({ destination: "TYO", days: 2, budget: 20000 }));
    expect(r).toMatchObject({ verdict: "unrealistic", cheapestPossible: 0 });
    expect(r.message).toContain("too short");
    for (const lang of ["pt", "br"] as const) expect(sayer(lang)(r.message)).not.toMatch(/too short|Add at least/);
  });
});

describe("wishes from checkout", () => {
  it("uses the area the traveller chose", async () => {
    const check = checkOf();
    const area = async (neighbourhood: "central" | "rail") => (await solve(check, { ...defaultDetails(check), neighbourhood })).options[0].hotels[0].tier;
    expect([await area("central"), await area("rail")]).toEqual(["3-central", "3-rail"]);
  });
  it("says so when a wish can't be promised", () => {
    const notes = wishNotes({ fareFlex: "changeable", ground: ["public", "step_free"] });
    expect(notes).toHaveLength(2);
    expect(wishNotes({ fareFlex: "nonrefundable", ground: ["public"] })).toEqual([]);
    for (const lang of ["pt", "br"] as const) for (const n of notes) for (const text of [n.title, n.text]) expect(sayer(lang)(text)).not.toMatch(/\b(you|the|access)\b/i);
  });
});

describe("plans edited by staff", () => {
  it("are saved as they are, but not with a dangerous link or a missing part", async () => {
    const check = checkOf({ tripType: "multi", stops: [{ code: "PAR", nights: 3 }, { code: "ROM", nights: 3 }] });
    const { options } = await solve(check, { ...defaultDetails(check), ground: ["self"] });
    const sent = () => JSON.parse(JSON.stringify(options));
    expect(plansOk(sent())).toBe(true);
    const line = sent(); line[0].lines[0].url = "javascript:alert(1)";
    const hotel = sent(); hotel[0].hotels[0].bookingUrl = "data:text/html,x";
    const empty = sent(); empty[0].lines[0].amount = null;
    expect([line, hotel, empty, "junk", [{}]].map(plansOk)).toEqual([false, false, false, false, false]);
  });
});

describe("a Blueprint that stopped halfway", () => {
  const paidAgo = (id: string, minutes: number, more: Partial<Order> = {}): Order => {
    const check = normalizeCheck(trip({ tripType: "single", stops: [], flightPattern: "return", childAges: [], hotelStars: 3, routing: "flexible", holidayTypes: [], reason: "holiday", flexDays: 0 }) as unknown as BudgetCheckInput);
    const at = new Date(Date.now() - minutes * 60_000).toISOString();
    return {
      id, createdAt: at, status: "paid", tier: "blueprint", check, details: { ...defaultDetails(check), email: "a@example.com", name: "Ann", nationality: "Portugal" }, demoPayment: true,
      payments: [{ ref: `demo_${id}`, processor: "mock", mode: "demo", tier: "blueprint", amount: 33, currency: "EUR", paidAt: at, receiptNo: `DEMO-${id}`, customerName: "Ann" }], ...more,
    };
  };
  it("is built later, but not while the first try may still run, and not after a cancellation", async () => {
    await saveOrder(paidAgo("stuck", 15));
    await saveOrder(paidAgo("busy", 2));
    await saveOrder(paidAgo("cancelled", 15, { cancellation: { at: today, name: "Ann", amount: 33, currency: "EUR" } }));
    await resumeDrafts();
    expect((await getOrder("stuck"))?.status).toBe("published");
    expect((await getOrder("busy"))?.status).toBe("paid");
    expect((await getOrder("cancelled"))?.status).toBe("paid");
  });
});

describe("exchange rates", () => {
  const xml = `<Cube time="${today}"><Cube currency="USD" rate="1.10"/><Cube currency="GBP" rate="0.86"/><Cube currency="ZAR" rate="18.98"/><Cube currency="AUD" rate="1.64"/><Cube currency="BRL" rate="6.04"/></Cube>`;
  it("come from the European Central Bank, unless the owner fixed one", async () => {
    expect(eurTo("ZAR")).toBe(20);
    vi.stubGlobal("fetch", async () => new Response(xml));
    await refreshRates();
    expect([eurTo("ZAR"), eurTo("AUD"), eurTo("BRL"), eurTo("EUR")]).toEqual([18.98, 1.64, 6.04, 1]);
    vi.stubEnv("FX_EUR_ZAR", "19.5");
    expect(eurTo("ZAR")).toBe(19.5);
    vi.unstubAllEnvs();
  });
  it("stay as they were when the bank can't be reached", async () => {
    setBankRates({ ZAR: 19 });
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    await expect(refreshRates()).rejects.toThrow("503");
    expect(eurTo("ZAR")).toBe(19);
  });
});
