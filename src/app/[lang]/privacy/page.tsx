import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { LEGAL } from "@/content/legal";
import { asLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(props: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const lang = asLang((await props.params).lang);
  const { title, description } = LEGAL[lang].pages.privacy;
  return pageMeta("/privacy", { title: `${title} · Travelfolio`, description }, lang);
}

export default async function PrivacyPage(props: PageProps<"/[lang]/privacy">) {
  return <LegalPage page="privacy" lang={asLang((await props.params).lang)} />;
}
