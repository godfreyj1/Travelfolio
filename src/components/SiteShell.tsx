import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import TrackVisit from "@/components/TrackVisit";
import { translator } from "@/i18n";
import { COMPANY } from "@/lib/company";
import { href, HTML_LANG, type Lang } from "@/lib/i18n";
import LanguageSwitch from "./LanguageSwitch";
import "@/app/globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/** The whole page around the content. The public site and the admin area each have their own root layout that uses it. */
export default function SiteShell({ lang, languageSwitch = true, children }: { lang: Lang; languageSwitch?: boolean; children: ReactNode }) {
  const t = translator(lang);
  return (
    <html lang={HTML_LANG[lang]} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4">
            <Link href={href(lang, "/")} className="text-xl font-bold tracking-tight text-brand-dark">
              Travel<span className="text-sky-500">folio</span>
            </Link>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
              <nav className="flex flex-wrap gap-x-5 gap-y-2">
                <Link href={href(lang, "/sample")} className="hover:text-brand">{t("Sample Blueprint")}</Link>
                <Link href={href(lang, "/#pricing")} className="hover:text-brand">{t("Pricing")}</Link>
                <Link href={href(lang, "/#check")} className="font-semibold text-brand">{t("Check my budget")}</Link>
              </nav>
              {languageSwitch && <Suspense><LanguageSwitch lang={lang} /></Suspense>}
            </div>
          </div>
        </header>
        <TrackVisit />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white text-xs text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-10 gap-y-4 px-5 py-6">
            <div className="max-w-xl space-y-1">
              <p>{t("© Travelfolio. We sell trip-planning Blueprints, not travel packages. You book and pay suppliers directly.")}</p>
              <p>{t("Travelfolio is run by {company}, tax number (NIF) {number}.", { company: COMPANY.name, number: COMPANY.taxNumber })} {lang === "en" ? COMPANY.address : COMPANY.addressPt}.</p>
              <p>{t("Questions?")} <a href={`mailto:${COMPANY.email}`} className="font-semibold text-brand underline">{COMPANY.email}</a></p>
            </div>
            <nav aria-label={t("Legal")} className="flex flex-wrap gap-x-4 gap-y-2">
              <Link href={href(lang, "/invoice")} className="hover:text-brand">{t("Request an invoice")}</Link>
              <Link href={href(lang, "/cancel")} className="hover:text-brand">{t("Cancel a purchase")}</Link>
              <Link href={href(lang, "/privacy")} className="hover:text-brand">{t("Privacy Policy")}</Link>
              <Link href={href(lang, "/terms")} className="hover:text-brand">{t("Terms of Use")}</Link>
              <Link href={href(lang, "/cookies")} className="hover:text-brand">{t("Cookie Policy")}</Link>
              {/* Portuguese law wants this link on the site of every company that sells to consumers. */}
              {COMPANY.complaintsBook && <a href="https://www.livroreclamacoes.pt" lang="pt-PT" className="hover:text-brand">Livro de Reclamações</a>}
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
