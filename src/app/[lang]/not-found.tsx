import Link from "next/link";
import { lang as rootLang } from "next/root-params";
import { translator } from "@/i18n";
import { asLang, href } from "@/lib/i18n";

export default async function NotFound() {
  const lang = asLang(await rootLang());
  const t = translator(lang);
  return (
    <div className="mx-auto max-w-xl px-5 py-20">
      <h1 className="text-2xl font-bold">{t("Page not found")}</h1>
      <p className="mt-2 text-sm text-slate-600">{t("This page doesn't exist or has moved.")} <Link href={href(lang, "/")} className="font-semibold text-brand underline">{t("Go to the home page")}</Link></p>
    </div>
  );
}
