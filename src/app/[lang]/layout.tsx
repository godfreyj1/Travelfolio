import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LangProvider from "@/components/LangProvider";
import SiteShell from "@/components/SiteShell";
import { browserMessages, translator } from "@/i18n";
import { asLang, isLang, LANGS } from "@/lib/i18n";

export async function generateMetadata(props: LayoutProps<"/[lang]">): Promise<Metadata> {
  const t = translator(asLang((await props.params).lang));
  return {
    title: t("Travelfolio · The whole trip, inside your budget"),
    description: t("One city, several cities or a whole country. Give us your cabin class, days and hard budget. We build the whole trip to fit."),
  };
}

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export default async function PublicLayout({ params, children }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <SiteShell lang={lang}><LangProvider lang={lang} messages={browserMessages(lang)}>{children}</LangProvider></SiteShell>;
}
