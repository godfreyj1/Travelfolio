/** The connection to Duffel (https://duffel.com/docs/api), shared by search (duffel.ts) and booking (duffel-orders.ts). */
const API = "https://api.duffel.com";

const key = () => (process.env.DUFFEL_ACCESS_TOKEN ?? "").trim();
export const duffelMode = (): "live" | "test" => (key().startsWith("duffel_live_") ? "live" : "test");

/**
 * A live key is ignored for now. Duffel's services agreement (clause 2.5(d)) bars using it to send people to other
 * sites to book, which today's Blueprint does, so a live key may only be used once flights are really booked here.
 */
export const duffelOn = () => Boolean(key()) && duffelMode() === "test";

export const duffelFetch = (method: "GET" | "POST", path: string, data?: object, timeoutMs = 25_000): Promise<Response> =>
  fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key()}`,
      "Duffel-Version": process.env.DUFFEL_VERSION ?? "v2",
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    ...(data ? { body: JSON.stringify({ data }) } : {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
