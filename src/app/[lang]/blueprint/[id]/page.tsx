import { notFound } from "next/navigation";
import BlueprintView from "@/components/BlueprintView";
import { isAdmin } from "@/lib/admin";
import { getOrder } from "@/lib/store";

export default async function BlueprintPage(props: PageProps<"/[lang]/blueprint/[id]">) {
  const { id } = await props.params;
  const order = await getOrder(id);
  if (!order || !order.options) notFound();
  // Visible to the traveller once paid and drafted; to staff always.
  if (!["in_review", "published"].includes(order.status) && !(await isAdmin())) notFound();
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">Travelfolio Trip Blueprint</p>
      <h1 className="mb-6 text-3xl font-bold">Your trip, inside your budget</h1>
      <BlueprintView check={order.check} options={order.options} itinerary={order.itinerary} entry={order.entry} checks={order.checks} insights={order.insights} />
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
