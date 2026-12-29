import Link from "next/link";
import { notFound } from "next/navigation";
import BlueprintView from "@/components/BlueprintView";
import MaskedPreview from "@/components/MaskedPreview";
import { translator } from "@/i18n";
import { asLang, href } from "@/lib/i18n";
import { STEP_FREE } from "@/lib/insights";
import { findShared, sharedView } from "@/lib/share";
import { tripTitle } from "@/lib/trip";

/** For travel companions: the plan only, without the customer's name, passport notes, payment or cancel links. */
export default async function SharedPage(props: PageProps<"/[lang]/shared/[key]">) {
  const { key, lang: l } = await props.params;
  const lang = asLang(l);
  const t = translator(lang);
  const order = await findShared(key);
  if (!order) notFound();
  const full = sharedView(order) === "full";
  // What the customer asked us about their own access needs stays with them.
  const insights = order.insights?.filter((i) => i.title !== STEP_FREE);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t("Shared with you")}</p>
      <h1 className="text-3xl font-bold">{tripTitle(order.check, t)}</h1>
      <p className="mt-1 mb-6 max-w-2xl text-sm text-slate-600">
        {t(full ? "A travel companion shared this plan with you. You can look at every option and open the booking links, but not change anything." : "A travel companion shared this preview with you. Compare the options and tell them which one you prefer.")}
      </p>
      {full
        ? <BlueprintView lang={lang} check={order.check} options={order.options!} itinerary={order.itinerary} insights={insights} />
        : <MaskedPreview lang={lang} check={order.check} options={order.options!} insights={insights} note={t("Prices can change and times are approximate. Names of airlines and stays show once the Blueprint has been bought.")} />}
      <p className="mt-8 text-sm"><Link href={href(lang, "/")} className="font-semibold text-brand underline">{t("Plan your own trip with Travelfolio")}</Link></p>
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
