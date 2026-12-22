import { translator } from "@/i18n";
import { sayer } from "@/i18n/stored";
import { dateTime } from "@/lib/dates";
import type { Lang } from "@/lib/i18n";
import type { PartCheck } from "@/lib/types";

const BADGE: Record<PartCheck["status"], [string, string]> = {
  passed: ["Checked", "bg-emerald-100 text-emerald-800"],
  live: ["Live price", "bg-emerald-100 text-emerald-800"],
  estimate: ["Estimate", "bg-amber-100 text-amber-800"],
  failed: ["Problem", "bg-rose-100 text-rose-800"],
};

/** What the platform checked automatically, and which prices are live vs estimated. */
export default function CheckList({ checks, staff = false, lang = "en" }: { checks: PartCheck[]; staff?: boolean; lang?: Lang }) {
  const t = translator(lang);
  const say = sayer(lang);
  if (!checks.length) return null;
  const rules = checks.filter((c) => c.status === "passed" || c.status === "failed");
  const parts = checks.filter((c) => c.status === "live" || c.status === "estimate");
  return (
    <section className="card">
      <h3 className="font-semibold">{t("How we checked this Blueprint")}</h3>
      <p className="mt-1 text-xs text-slate-500">{t("Checked automatically on {date}.", { date: dateTime(checks[0].checkedAt, lang) })}</p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <ul className="space-y-2 text-sm">
          {rules.map((c) => (
            <li key={c.part}><span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-semibold ${BADGE[c.status][1]}`}>{t(BADGE[c.status][0])}</span><b>{t(c.part)}:</b> {say(c.note)}</li>
          ))}
        </ul>
        <ul className="space-y-2 text-sm">
          {parts.map((c) => (
            <li key={c.part}><span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-semibold ${BADGE[c.status][1]}`}>{t(BADGE[c.status][0])}</span><b>{t(c.part)}:</b> {say(c.note)}{staff && c.needs ? <span className="block text-xs text-slate-500">To make this live: {c.needs}</span> : null}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
