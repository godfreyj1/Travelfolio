"use client";

import { useEffect } from "react";
import { attribution } from "@/lib/attribution";
import { barePath } from "@/lib/i18n";

let counted = false;

/** Counts one visit per page load of the public site. Sends only the source, nothing about the visitor. */
export default function TrackVisit() {
  useEffect(() => {
    const from = attribution();
    if (counted || /^\/(admin|order|blueprint)(\/|$)/.test(barePath(window.location.pathname))) return;
    counted = true;
    fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(from), keepalive: true }).catch(() => undefined);
  }, []);
  return null;
}
