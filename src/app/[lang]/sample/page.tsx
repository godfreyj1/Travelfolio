import BlueprintView from "@/components/BlueprintView";
import MaskedPreview from "@/components/MaskedPreview";
import { translator } from "@/i18n";
import { asLang } from "@/lib/i18n";
import { freeInsights, fullInsights } from "@/lib/insights";
import { pageMeta } from "@/lib/seo";
import { SAMPLE, sampleTrip } from "@/lib/sample";

export async function generateMetadata(props: PageProps<"/[lang]/sample">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  return pageMeta("/sample", {
    title: t("Sample trip plan: Lisbon to Japan for €4,200 · Travelfolio"),
    description: t("See an example Travelfolio Blueprint: 10 nights in Tokyo and Kyoto in Premium Economy under a €4,200 cap, with flights, stays, trains and sights costed line by line."),
  }, lang);
}

export default async function SamplePage(props: PageProps<"/[lang]/sample">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  const { options, days } = await sampleTrip();
  const flights = options[0]?.lines.find((l) => l.category === "flights")?.amount ?? 0;
  const free = freeInsights(SAMPLE, flights);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t("Illustrative example")}</p>
      <h1 className="mb-2 text-3xl font-bold">{t("Sample budget breakdown")}</h1>
      <p className="mb-6 max-w-2xl text-sm text-slate-600">{t("1 traveller, Lisbon to Japan for 10 nights (Tokyo, then Kyoto), flying into Tokyo and home from Osaka, Premium Economy, travel insurance included, hard cap of €4,200. Numbers are estimates to show the format; a paid Blueprint is checked automatically and labels which prices are live.")}</p>
      <h2 className="mb-3 text-xl font-bold">{t("1. The free preview you see before buying")}</h2>
      <MaskedPreview lang={lang} check={SAMPLE} options={options} insights={free} />
      <h2 className="mt-12 mb-3 text-xl font-bold">{t("2. The full Blueprint you unlock")}</h2>
      <BlueprintView lang={lang} check={SAMPLE} options={options} itinerary={days} insights={[...free, ...fullInsights(SAMPLE, options[0])]} />
    </div>
  );
}
