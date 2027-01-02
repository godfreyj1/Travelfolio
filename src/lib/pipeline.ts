/** Preview (free, masked) -> payment -> AI draft -> automatic checks -> published. */
import { wantsHome } from "./stay";
import { draftItinerary } from "./ai";
import { paymentsOf } from "./billing";
import { freeInsights, fullInsights, wishNotes } from "./insights";
import { afterPlan } from "./deliver";
import { sendChoice, sendConfirmation } from "./order-mail";
import { withTickets } from "./providers/ignav";
import { allow } from "./ratelimit";
import { solve } from "./solver";
import { getOrder, listOrders, updateOrder } from "./store";
import { allLive, blocks, verifyBlueprint } from "./verify";
import type { Lang } from "./i18n";
import type { BlueprintDetails, BudgetCheckInput, PlanOption } from "./types";

/** Defaults used before the traveller has given the paid-step details. */
export function defaultDetails(check: BudgetCheckInput): BlueprintDetails {
  return {
    email: "", name: "", nationality: "", bags: 1, fareFlex: "nonrefundable",
    maxStops: check.routing === "direct" ? 0 : 2, minLayoverHours: 1.5,
    neighbourhood: "any", ground: ["public"], country: "ZA", priority: "cabin",
  };
}

async function plan(check: BudgetCheckInput, details: BlueprintDetails): Promise<PlanOption[]> {
  const r = await solve(check, details, "full");
  if (r.options.length) return r.options;
  return r.closest ? [r.closest] : [];
}

/** Free preview shown before payment. Stored on the order; masked when displayed. */
export async function previewOrder(id: string) {
  const order = await getOrder(id);
  if (!order) return null;
  const options = await plan(order.check, defaultDetails(order.check));
  const flights = options[0]?.lines.find((l) => l.category === "flights")?.amount ?? 0;
  return updateOrder(id, { options, insights: freeInsights(order.check, flights) });
}

/** Everything around the chosen options: day plan, notes, tips and the automatic checks. */
async function write(check: BudgetCheckInput, details: BlueprintDetails, options: PlanOption[], lang?: Lang) {
  const draft = await draftItinerary(check, details, options[0], lang);
  const flights = options[0].lines.find((l) => l.category === "flights")?.amount ?? 0;
  const insights = [...freeInsights(check, flights), ...wishNotes(details, wantsHome(check)), ...fullInsights(check, options[0])];
  const checks = verifyBlueprint(check, details, options, Boolean(draft.entry));
  return { itinerary: draft.days, entry: draft.entry, insights, checks, pricesVerifiedAt: allLive(checks) ? new Date().toISOString() : undefined };
}

/** A whole plan that isn't stored yet. `accept` looks at the options first, so no day plan is written for ones we won't use. */
export async function buildPlan(check: BudgetCheckInput, details: BlueprintDetails, lang: Lang | undefined, accept: (options: PlanOption[]) => boolean) {
  const found = await plan(check, details);
  if (!accept(found)) return { accepted: false as const, options: found };
  const options = await withTickets(check, found);
  return { accepted: true as const, options, ...(await write(check, details, options, lang)) };
}

/**
 * Drafting takes a while; a refund or cancellation made in the meantime must stand. A Blueprint
 * that passes the automatic checks is published straight away, unless the customer must accept a
 * trade-off or the confirmation email isn't sent yet (deliver.ts). One that fails goes to
 * "in_review", which the admin shows as needing a person.
 */
export async function draftOrder(id: string) {
  const order = await getOrder(id);
  if (!order || !order.details) return null;
  if (order.cancellation && !order.publishedAt) return order;
  const options = await withTickets(order.check, await plan(order.check, order.details));
  if (!options.length) {
    const checks = verifyBlueprint(order.check, order.details, [], false);
    return updateOrder(id, (o) => ({ ...afterPlan({ ...o, options: [] }, true), options: [], checks, reviewerNotes: "No flights met the routing/connection rules. Contact the customer: change the trip or refund." }));
  }
  const { checks, ...written } = await write(order.check, order.details, options, order.lang);
  const drafted = await updateOrder(id, (o) => ({
    // Before delivery, a new plan needs a new answer. Afterwards the answer is kept as proof, and only the recheck is out of date.
    ...(o.publishedAt ? { recheck: undefined } : { tradeoff: undefined }), ...afterPlan({ ...o, options, tradeoff: undefined }, blocks(checks, Boolean(o.publishedAt))), options, checks, ...written,
    change: undefined, // staff made a new plan, so the customer's first one is out of date too
  }));
  await sendChoice(id);
  return drafted;
}

/**
 * For background use after a payment: a failure is logged and shows up on the admin overview.
 * The confirmation goes first, because the right to cancel only ends if it was sent before delivery.
 */
export async function draftSafely(id: string) {
  try {
    await sendConfirmation(id).catch((e) => console.error("[mail]", id, e));
    await draftOrder(id);
  } catch (e) {
    console.error("[draft] failed", id, e);
  }
}

const RESUME_AFTER = 10 * 60_000; // longer than any draft takes, so one that is still running isn't started twice
const RESUME_TRIES = 6;

/** Builds paid Blueprints that stopped halfway, because the site was updated at that moment or a supplier failed. */
export async function resumeDrafts(now = Date.now()): Promise<void> {
  for (const o of await listOrders()) {
    const paid = paymentsOf(o).at(-1)?.paidAt;
    if (o.status !== "paid" || o.cancellation || !paid || now - Date.parse(paid) < RESUME_AFTER || now - Date.parse(paid) > 2 * 864e5) continue;
    if (allow(`resume:${o.id}`, RESUME_TRIES, 24 * 36e5)) await draftSafely(o.id);
  }
}
