import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Page not found · Página não encontrada · Travelfolio" };

/** For addresses that don't exist. It can't know the visitor's language, so it uses both. */
export default function GlobalNotFound() {
  return (
    <html lang="en-GB">
      <body>
        <main className="mx-auto max-w-xl space-y-8 px-5 py-20 font-sans">
          <a href="/" className="text-xl font-bold tracking-tight text-brand-dark">Travel<span className="text-sky-500">folio</span></a>
          <div><h1 className="text-2xl font-bold">Page not found</h1><p className="mt-2 text-sm text-slate-600">This page doesn&apos;t exist or has moved. <a href="/" className="font-semibold text-brand underline">Go to the home page</a></p></div>
          <div lang="pt-PT"><p className="text-2xl font-bold">Página não encontrada</p><p className="mt-2 text-sm text-slate-600">Esta página não existe ou mudou de endereço. <a href="/pt" className="font-semibold text-brand underline">Ir para a página inicial</a></p></div>
        </main>
      </body>
    </html>
  );
}
