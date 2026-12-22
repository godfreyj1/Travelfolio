"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AdminNav({ links }: { links: Array<[string, string]> }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-1 text-sm">
      {links.map(([href, name]) => {
        const here = href === "/admin" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={here ? "page" : undefined} className={`rounded-lg px-3 py-2 ${here ? "bg-brand font-semibold text-white" : "text-slate-700 hover:bg-brand-mist"}`}>{name}</Link>;
      })}
    </nav>
  );
}
