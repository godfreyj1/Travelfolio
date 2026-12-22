import { Suspense } from "react";
import InvoiceRequestForm from "@/components/InvoiceRequestForm";
import { translator } from "@/i18n";
import { asLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(props: PageProps<"/[lang]/invoice">) {
  const lang = asLang((await props.params).lang);
  const t = translator(lang);
  return pageMeta("/invoice", {
    title: t("Request an invoice · Travelfolio"),
    description: t("Ask Travelfolio to email you the invoice for your planning fee. You need your booking reference and the email address you ordered with."),
  }, lang);
}

export default async function InvoicePage(props: PageProps<"/[lang]/invoice">) {
  const t = translator(asLang((await props.params).lang));
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-bold">{t("Request an invoice")}</h1>
      <p className="mt-2 mb-6 text-sm text-slate-600">{t("We'll email you the invoice for the planning fee you paid Travelfolio. For flights, stays and activities, ask the supplier you booked with.")}</p>
      <Suspense fallback={<div className="card h-96 animate-pulse bg-brand-mist" />}>
        <InvoiceRequestForm />
      </Suspense>
    </div>
  );
}
