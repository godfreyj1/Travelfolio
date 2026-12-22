import { Suspense } from "react";
import InvoiceRequestForm from "@/components/InvoiceRequestForm";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/invoice", {
  title: "Request an invoice · Travelfolio",
  description: "Ask Travelfolio to email you the invoice for your planning fee. You need your booking reference and the email address you ordered with.",
});

export default function InvoicePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-bold">Request an invoice</h1>
      <p className="mt-2 mb-6 text-sm text-slate-600">We&apos;ll email you the invoice for the planning fee you paid Travelfolio. For flights, stays and activities, ask the supplier you booked with.</p>
      <Suspense fallback={<div className="card h-96 animate-pulse bg-brand-mist" />}>
        <InvoiceRequestForm />
      </Suspense>
    </div>
  );
}
