import Link from "next/link";
import { Suspense } from "react";
import CancelForm from "@/components/CancelForm";
import { translator } from "@/i18n";
import { asLang, href } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(props: PageProps<"/[lang]/cancel">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  return pageMeta("/cancel", {
    title: t("Cancel a purchase · Travelfolio"),
    description: t("Cancel your Travelfolio purchase within 14 days. You need your booking reference and the email address you ordered with."),
  }, lang);
}

export default async function CancelPage(props: PageProps<"/[lang]/cancel">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-bold">{t("Cancel a purchase")}</h1>
      <p className="mt-2 mb-6 text-sm text-slate-600">{t("Use this form to cancel what you bought from Travelfolio within 14 days.")} <Link className="text-brand underline" href={href(lang, "/terms#cancel")}>{t("When you can cancel")}</Link>. {t("Flights, stays and activities have to be cancelled with the supplier you booked with.")}</p>
      <Suspense fallback={<div className="card h-72 animate-pulse bg-brand-mist" />}>
        <CancelForm />
      </Suspense>
    </div>
  );
}
