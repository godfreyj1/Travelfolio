import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "Page not found · Página não encontrada · Travelfolio" };

/** For addresses that don't exist. It can't know the visitor's language, so it uses English and Portuguese. */
export default function GlobalNotFound() {
  return (
    <html lang="en-GB">
      <body>
        <main className="mx-auto max-w-xl space-y-8 px-5 py-20 font-sans">
          <Link href="/" className="text-xl font-bold tracking-tight text-brand-dark">Travel<span className="text-sky-500">folio</span></Link>
          <div><h1 className="text-2xl font-bold">Page not found</h1><p className="mt-2 text-sm text-slate-600">This page doesn&apos;t exist or has moved. <Link href="/" className="font-semibold text-brand underline">Go to the home page</Link></p></div>
          <div lang="pt-PT"><p className="text-2xl font-bold">Página não encontrada</p><p className="mt-2 text-sm text-slate-600">Esta página não existe ou mudou de endereço. <Link href="/pt" className="font-semibold text-brand underline">Ir para a página inicial</Link></p></div>
        </main>
      </body>
    </html>
  );
}
