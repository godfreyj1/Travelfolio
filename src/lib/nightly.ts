/** Jobs the site runs by itself, so no scheduler is needed on the host. Safe to repeat. */
import { tidyCalls } from "./calls";
import { getSettings } from "./settings";
import { mutateOrders } from "./store";
import { tidyPlaces } from "./vat";

/** Deletes personal data we no longer may keep, also when there are no new sales. */
export async function tidyOldData(now = new Date()): Promise<void> {
  const { vat } = await getSettings();
  await mutateOrders((all) => { tidyPlaces(all, vat.keepYears, now); tidyCalls(all, now); });
}

const g = globalThis as typeof globalThis & { __tfNightly?: boolean };

/** Runs shortly after the site starts, then once a day. */
export function startNightly(): void {
  if (g.__tfNightly) return;
  g.__tfNightly = true;
  const run = () => void tidyOldData().catch((e) => console.error("[nightly]", e));
  setTimeout(run, 60_000).unref();
  setInterval(run, 24 * 3_600_000).unref();
}
