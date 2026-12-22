import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import TrackVisit from "@/components/TrackVisit";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Travelfolio · The whole trip, inside your budget",
  description: "One city, several cities or a whole country. Give us your cabin class, days and hard budget. We build the whole trip to fit.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
            <Link href="/" className="text-xl font-bold tracking-tight text-brand-dark">
              Travel<span className="text-sky-500">folio</span>
            </Link>
            <nav className="flex gap-5 text-sm text-slate-600">
              <Link href="/sample" className="hover:text-brand">Sample Blueprint</Link>
              <Link href="/#pricing" className="hover:text-brand">Pricing</Link>
              <Link href="/#check" className="font-semibold text-brand">Check my budget</Link>
            </nav>
          </div>
        </header>
        <TrackVisit />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white text-xs text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-5 py-6">
            <p>© Travelfolio. We sell trip-planning Blueprints, not travel packages. You book and pay suppliers directly.</p>
            <p className="flex gap-4"><Link href="/invoice" className="hover:text-brand">Request an invoice</Link><Link href="/terms" className="hover:text-brand">Terms &amp; privacy</Link></p>
          </div>
        </footer>
      </body>
    </html>
  );
}
