import { notFound } from "next/navigation";
import BlueprintView from "@/components/BlueprintView";
import { translator } from "@/i18n";
import { isAdmin } from "@/lib/admin";
import { isDelivered } from "@/lib/deliver";
import { asLang } from "@/lib/i18n";
import { getOrder } from "@/lib/store";

export default async function BlueprintPage(props: PageProps<"/[lang]/blueprint/[id]">) {
  const { id, lang: l } = await props.params;
  const lang = asLang(l);
  const t = translator(lang);
  const order = await getOrder(id);
  if (!order || !order.options) notFound();
  // Visible to the traveller once delivered; to staff always.
  if (!isDelivered(order) && !(await isAdmin())) notFound();
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t("Travelfolio Trip Blueprint")}</p>
      <h1 className="mb-6 text-3xl font-bold">{t("Your trip, inside your budget")}</h1>
      <BlueprintView lang={lang} check={order.check} options={order.options} itinerary={order.itinerary} entry={order.entry} checks={order.checks} insights={order.insights} />
    </div>
  );
}

/** Reads per-request data (cookies, orders); render on demand. */
export const instant = false;
