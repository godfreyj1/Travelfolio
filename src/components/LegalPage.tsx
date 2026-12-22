import Link from "next/link";
import type { ReactNode } from "react";
import { LAWYER_APPROVED, LEGAL, LEGAL_VERSION, type Block, type LegalPageName } from "@/content/legal";
import { href, HTML_LANG, type Lang } from "@/lib/i18n";

/** Turns **bold** and [links](address) into elements. */
function rich(text: string, lang: Lang): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!link) return part;
    const [, label, to] = link;
    return to.startsWith("/")
      ? <Link key={i} href={href(lang, to)} className="text-brand underline">{label}</Link>
      : <a key={i} href={to} className="break-words text-brand underline">{label}</a>;
  });
}

function BlockView({ block, lang }: { block: Block; lang: Lang }) {
  if (typeof block === "string") return <p>{rich(block, lang)}</p>;
  if ("list" in block) return <ul className="list-disc space-y-1 pl-5">{block.list.map((item) => <li key={item}>{rich(item, lang)}</li>)}</ul>;
  // On a phone each row becomes a small card, with the column names repeated.
  return (
    <table className="block w-full text-left sm:table sm:border sm:border-slate-200 sm:bg-white">
      <thead className="sr-only bg-brand-mist text-ink sm:not-sr-only sm:table-header-group">
        <tr>{block.head.map((h) => <th key={h} scope="col" className="p-3 align-top font-semibold">{h}</th>)}</tr>
      </thead>
      <tbody className="block space-y-3 sm:table-row-group">
        {block.rows.map((row) => (
          <tr key={row[0]} className="block rounded-lg border border-slate-200 bg-white p-3 sm:table-row sm:p-0">
            {row.map((cell, i) => (
              <td key={i} className="block py-1 align-top sm:table-cell sm:border-t sm:border-slate-200 sm:p-3">
                {i > 0 && <span className="block text-xs font-semibold text-slate-500 sm:hidden">{block.head[i]}</span>}
                {rich(cell, lang)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function LegalPage({ page, lang }: { page: LegalPageName; lang: Lang }) {
  const texts = LEGAL[lang];
  const doc = texts.pages[page];
  const updated = new Intl.DateTimeFormat(HTML_LANG[lang], { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${LEGAL_VERSION.slice(0, 10)}T00:00:00Z`));
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-5 py-10 text-sm leading-6 text-slate-700">
      {!LAWYER_APPROVED && <p className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">{rich(texts.draft, lang)}</p>}
      <header>
        <h1 className="text-3xl font-bold text-ink">{doc.title}</h1>
        <p className="mt-1 text-slate-500">{texts.updatedLabel}: {updated}</p>
      </header>
      {doc.intro.map((b, i) => <BlockView key={i} block={b} lang={lang} />)}
      {doc.sections.length > 5 && (
        <nav aria-label={texts.contents} className="card !p-4">
          <p className="font-semibold text-ink">{texts.contents}</p>
          <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {doc.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-brand hover:underline">{s.title}</a></li>)}
          </ul>
        </nav>
      )}
      {doc.sections.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-6 space-y-3 pt-4">
          <h2 className="text-lg font-semibold text-ink">{s.title}</h2>
          {s.body.map((b, i) => <BlockView key={i} block={b} lang={lang} />)}
        </section>
      ))}
    </article>
  );
}
