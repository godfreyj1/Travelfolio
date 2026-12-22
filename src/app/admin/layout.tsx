import SiteShell from "@/components/SiteShell";

export const metadata = { title: "Admin · Travelfolio", robots: { index: false } };

/** Staff work in English. */
export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return <SiteShell lang="en" languageSwitch={false}>{children}</SiteShell>;
}
