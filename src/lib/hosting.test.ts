import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, expect, it, vi } from "vitest";
import { publicUrl } from "./http";
import { tidyOldData } from "./nightly";
import { forwardedIp } from "./ratelimit";
import { getOrder, saveOrder } from "./store";
import { storageProblem } from "./storage";
import type { Order } from "./types";

afterEach(() => vi.unstubAllEnvs());

it("reads the visitor's address from the header the host controls", () => {
  const h = new Headers({ "x-forwarded-for": "6.6.6.6, 102.65.1.1, 10.0.0.1", "cf-connecting-ip": "102.65.1.1" });
  vi.stubEnv("RENDER", "true");
  expect(forwardedIp(h)).toBe("102.65.1.1");
  expect(forwardedIp(new Headers({ "x-forwarded-for": "6.6.6.6" }))).toBe("local");
  vi.stubEnv("RENDER", "");
  expect(forwardedIp(h)).toBe("10.0.0.1");
});

it("uses Render's own address until a domain is set", () => {
  vi.stubEnv("PUBLIC_BASE_URL", "");
  vi.stubEnv("RENDER_EXTERNAL_URL", "https://travelfolio.onrender.com");
  expect(publicUrl()).toBe("https://travelfolio.onrender.com");
  vi.stubEnv("PUBLIC_BASE_URL", "https://example.com/");
  expect(publicUrl()).toBe("https://example.com");
  vi.stubEnv("PUBLIC_BASE_URL", " example.com ");
  expect(publicUrl()).toBe("https://example.com");
});

it("warns when Render would throw the orders away", async () => {
  vi.stubEnv("RENDER", "");
  expect(await storageProblem()).toBeNull();
  vi.stubEnv("RENDER", "true");
  vi.stubEnv("DATA_DIR", "");
  expect(await storageProblem()).toContain("DATA_DIR isn't set");
  vi.stubEnv("DATA_DIR", path.join(process.cwd(), "node_modules", ".tf-test"));
  expect(await storageProblem()).toContain("isn't on a Render disk");
  if (process.platform !== "linux") return;
  vi.stubEnv("DATA_DIR", "/dev/shm/tf-test"); // a separate mount, like Render's disk
  expect(await storageProblem()).toBeNull();
});

it("deletes old call details without new sales", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(path.join(tmpdir(), "tf-")));
  const call = { doneAt: "2027-01-01T00:00:00Z", log: [{ at: "2027-01-01T00:00:00Z", by: "Ann", result: "done", note: "private" }] };
  await saveOrder({ id: "x", createdAt: "2027-01-01T00:00:00Z", details: { name: "Marta", phone: "+351 912 345 678" }, call } as unknown as Order);
  await tidyOldData(new Date("2027-02-01T00:00:00Z"));
  expect((await getOrder("x"))?.details?.phone).toBeTruthy();
  await tidyOldData(new Date("2027-09-01T00:00:00Z"));
  const o = await getOrder("x");
  expect(o?.details?.phone).toBeUndefined();
  expect(o?.call?.log[0].note).toBe("");
});
