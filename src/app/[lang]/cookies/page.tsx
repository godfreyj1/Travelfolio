import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { LEGAL } from "@/content/legal";
import { asLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(props: PageProps<"/[lang]/cookies">): Promise<Metadata> {
  const lang = asLang((await props.params).lang);
  const { title, description } = LEGAL[lang].pages.cookies;
  return pageMeta("/cookies", { title: `${title} · Travelfolio`, description }, lang);
}

export default async function CookiesPage(props: PageProps<"/[lang]/cookies">) {
  return <LegalPage page="cookies" lang={asLang((await props.params).lang)} />;
}
