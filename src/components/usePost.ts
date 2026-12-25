"use client";

import { useEffect, useState } from "react";
import { useLang } from "./LangProvider";

type Answer<T> = { ok: true; data: T } | { ok: false; error: string; data?: Partial<T> };

/**
 * Sends a form to the server and always comes back with an answer: a dropped connection, a server that is
 * restarting or a wait longer than `seconds` all end in a message the visitor can act on.
 *
 * `busy` ends when the visitor leaves the page. Next.js keeps a page and its state when they move on, and browsers
 * keep it when they go to the payment page, so a form left busy would still be stuck when they come back.
 */
export function usePost() {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", onShow);
    return () => { window.removeEventListener("pageshow", onShow); setBusy(false); };
  }, []);

  async function post<T>(path: string, body: object, seconds: number): Promise<Answer<T>> {
    let r: Response;
    let text: string;
    try {
      r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(seconds * 1000) });
      text = await r.text();
    } catch (e) {
      return { ok: false, error: (e as Error).name === "TimeoutError" ? t("This is taking longer than it should. Please try again.") : t("We couldn't reach Travelfolio. Check your connection and try again.") };
    }
    try {
      const data = JSON.parse(text);
      return r.ok ? { ok: true, data } : { ok: false, error: data.error || t("That didn't work. Please try again."), data };
    } catch { // not our own answer, such as the host's error page during an update
      return { ok: false, error: t("Travelfolio isn't available right now. Please try again in a minute.") };
    }
  }
  return { busy, setBusy, post };
}
