import Link from "next/link";
import { lang as rootLang } from "next/root-params";
import { translator } from "@/i18n";
import { COMPANY } from "@/lib/company";
import { asLang, href } from "@/lib/i18n";

export default async function TripNotFound() {
  const lang = asLang(await rootLang());
  const t = translator(lang);
  return (
    <div className="mx-auto max-w-xl px-5 py-20">
      <h1 className="text-2xl font-bold">{t("We don't have this trip")}</h1>
      <p className="mt-2 text-sm text-slate-600">{t("Trips that aren't paid for are deleted after 72 hours. You can check your budget again for free.")} <Link href={href(lang, "/")} className="font-semibold text-brand underline">{t("Go to the home page")}</Link></p>
      <p className="mt-2 text-sm text-slate-600">{t("If you paid for this trip, write to us with your booking reference:")} <a href={`mailto:${COMPANY.email}`} className="text-brand underline">{COMPANY.email}</a></p>
    </div>
  );
}
