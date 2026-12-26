import type { Metadata } from "next";
import { Suspense } from "react";
import { StopRemindersForm } from "@/components/ReminderForms";
import { translator } from "@/i18n";
import { asLang } from "@/lib/i18n";

export async function generateMetadata(props: PageProps<"/[lang]/stop-reminders">): Promise<Metadata> {
  const t = translator(asLang((await props.params).lang));
  return { title: `${t("Stop reminders")} · Travelfolio`, robots: { index: false } };
}

export default async function StopRemindersPage(props: PageProps<"/[lang]/stop-reminders">) {
  const t = translator(asLang((await props.params).lang));
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <h1 className="text-3xl font-bold">{t("Stop reminders")}</h1>
      <p className="mt-2 mb-6 text-sm text-slate-600">{t("We won't send trip reminders to your email address again, even if someone asks for one. You'll still get emails about anything you buy.")}</p>
      <Suspense fallback={<div className="card h-24 animate-pulse bg-brand-mist" />}><StopRemindersForm /></Suspense>
    </div>
  );
}
