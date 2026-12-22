import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { LEGAL } from "@/content/legal";
import { asLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(props: PageProps<"/[lang]/terms">): Promise<Metadata> {
  const lang = asLang((await props.params).lang);
  const { title, description } = LEGAL[lang].pages.terms;
  return pageMeta("/terms", { title: `${title} · Travelfolio`, description }, lang);
}

export default async function TermsPage(props: PageProps<"/[lang]/terms">) {
  return <LegalPage page="terms" lang={asLang((await props.params).lang)} />;
}
