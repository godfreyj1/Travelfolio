"use client";

import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { barePath, href, HTML_LANG, isPortuguese, LANG_COOKIE, LANG_NAME, LANGS, type Lang } from "@/lib/i18n";

const remember = (to: Lang) => {
  document.cookie = `${LANG_COOKIE}=${to}; path=/; max-age=31536000; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
};

/** Plain links to the same page in each language, so they also work for search engines and without JavaScript. */
export default function LanguageSwitch({ lang }: { lang: Lang }) {
  const path = barePath(usePathname());
  function choose(e: MouseEvent<HTMLAnchorElement>, to: Lang) {
    remember(to);
    e.currentTarget.href = href(to, path) + window.location.search + window.location.hash;
  }
  return (
    <div role="group" aria-label={isPortuguese(lang) ? "Idioma" : "Language"} className="no-print flex overflow-hidden rounded-lg border border-slate-300 text-xs font-semibold">
      {LANGS.map((l) => (
        <a key={l} href={href(l, path)} hrefLang={HTML_LANG[l]} lang={HTML_LANG[l]} aria-current={l === lang ? "true" : undefined} aria-label={LANG_NAME[l]} title={LANG_NAME[l]}
          onClick={(e) => choose(e, l)} className={`px-2 py-1.5 sm:px-2.5 ${l === lang ? "bg-brand text-white" : "bg-white text-slate-600 hover:bg-brand-mist"}`}>
          {l.toUpperCase()}
        </a>
      ))}
    </div>
  );
}
