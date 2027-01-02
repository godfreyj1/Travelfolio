/** Jobs the site runs by itself, so no scheduler is needed on the host. Safe to repeat. */
import { tidyCalls } from "./calls";
import { refreshRates } from "./ecb";
import { tidyFlights } from "./flight-booking";
import { retryConfirmations, sendMissedMail } from "./order-mail";
import { resumeDrafts } from "./pipeline";
import { sendAutomatically } from "./primavera";
import { getSettings } from "./settings";
import { mutateOrders } from "./store";
import { deleteExpired, sendReminders } from "./unpaid";
import { tidyPlaces } from "./vat";

/** Deletes personal data we no longer may keep, also when there are no new sales. */
export async function tidyOldData(now = new Date()): Promise<void> {
  const { vat } = await getSettings();
  await mutateOrders((all) => { tidyPlaces(all, vat.keepYears, now); tidyCalls(all, now); });
}

const g = globalThis as typeof globalThis & { __tfNightly?: boolean };

/** Runs shortly after the site starts, then every three hours, so a finished day is invoiced early the next morning. */
export function startNightly(): void {
  if (g.__tfNightly) return;
  g.__tfNightly = true;
  const later = (job: () => Promise<void>) => void job().catch((e) => console.error("[nightly]", e));
  later(refreshRates);
  const run = () => {
    for (const job of [() => tidyOldData(), sendAutomatically, () => sendMissedMail(), () => refreshRates()]) later(job);
  };
  setTimeout(run, 60_000).unref();
  setInterval(run, 3 * 3_600_000).unref();
  const unpaid = () => later(async () => { await sendReminders(); await deleteExpired(); });
  setTimeout(unpaid, 2 * 60_000).unref();
  setInterval(unpaid, 3_600_000).unref();
  setInterval(() => { later(() => retryConfirmations()); later(() => resumeDrafts()); later(() => tidyFlights()); }, 5 * 60_000).unref();
}
