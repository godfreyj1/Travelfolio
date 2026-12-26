import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { translator } from "@/i18n";
import { bookingRefOf, paymentsOf } from "@/lib/billing";
import { fmtExact } from "@/lib/currency";
import { dateTime, dayMonthYear, termsLabel } from "@/lib/dates";
import { asLang, href } from "@/lib/i18n";
import { tierName } from "@/lib/payments";
import { getSettings, sellerNow } from "@/lib/settings";
import { getOrder } from "@/lib/store";
import { tripTitle } from "@/lib/trip";

export async function generateMetadata(props: PageProps<"/[lang]/order/[id]/receipt">) {
  return { title: translator(asLang((await props.params).lang))("Proof of payment · Travelfolio"), robots: { index: false } };
}

/** Printable proof of payment for each payment on an order. For the customer and for staff. */
export default async function Receipt(props: PageProps<"/[lang]/order/[id]/receipt">) {
  const { id, lang: l } = await props.params;
  const lang = asLang(l);
  const t = translator(lang);
  const order = await getOrder(id);
  const payments = order ? paymentsOf(order) : [];
  if (!order || !payments.length) notFound();
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <div className="no-print flex items-center justify-between"><Link href={href(lang, `/order/${id}`)} className="text-sm text-brand underline">{t("Back to your trip")}</Link><PrintButton /></div>
      <p className="no-print text-sm text-slate-600">{t("Need your invoice?")} <Link className="font-semibold text-brand underline" href={href(lang, `/invoice?ref=${encodeURIComponent(bookingRefOf(order))}`)}>{t("Ask us to send it")}</Link></p>
      {payments.map((p) => {
        const seller = p.seller ?? sellerNow(settings);
        const refunds = (order.refunds ?? []).filter((r) => r.paymentRef === p.ref && (r.status === "processed" || r.status === "pending"));
        return (
          <article key={p.ref} className="card text-sm">
            {p.mode !== "live" && <p className="mb-4 rounded-lg bg-violet-100 px-4 py-2 text-center font-semibold text-violet-900">{t(p.mode === "test" ? "TEST: no money was charged" : "DEMO: no money was charged")}</p>}
            <div className="flex flex-wrap justify-between gap-4">
              <div><h1 className="text-2xl font-bold">{t("Proof of payment")}</h1><p className="text-slate-600">{p.receiptNo}<br />{dateTime(p.paidAt, lang)}</p></div>
              <div className="text-right"><p className="font-semibold">{seller.legalName || "Travelfolio"}</p>{[seller.address, seller.regNo && t("Reg. no. {n}", { n: seller.regNo }), seller.email].filter(Boolean).map((l) => <p key={l} className="text-slate-600">{l}</p>)}</div>
            </div>
            {p.customerName && <p className="mt-5"><span className="text-slate-600">{t("Paid by")}</span> {p.customerName}</p>}
            <table className="mt-5 w-full">
              <tbody>
                <tr className="border-y border-slate-200"><td className="py-3">1 × {t(tierName(p.tier))}<br /><span className="text-slate-600">{tripTitle(order.check, t)}, {t("{n} days from {date}", { n: order.check.days, date: dayMonthYear(order.check.departDate) })}</span></td><td className="py-3 text-right align-top tabular-nums">{fmtExact(p.amount, p.currency, lang)}</td></tr>
                <tr className="font-semibold"><td className="pt-3">{t("Total paid")}</td><td className="pt-3 text-right tabular-nums">{fmtExact(p.amount, p.currency, lang)}</td></tr>
                {refunds.map((r) => <tr key={r.id}><td className="pt-2">{t("Refund")}, {dateTime(r.at, lang)}{r.status === "pending" ? ` ${t("(on its way)")}` : ""}</td><td className="pt-2 text-right tabular-nums">-{fmtExact(r.amount, r.currency, lang)}</td></tr>)}
              </tbody>
            </table>
            <p className="mt-6"><span className="text-slate-600">{t("Booking reference")}</span> <b>{bookingRefOf(order)}</b></p>
            <p className="mt-3 text-xs text-slate-500">{t("This is a proof of payment, not an invoice. It covers our planning fee only. Flights, stays and activities are booked and paid for directly with each supplier.")} {t("Payment reference")} {p.ref}.</p>
            {order.agreement && <p className="mt-3 text-xs text-slate-500">
              {t("When you ordered ({date}), you accepted our Terms of Use of {version} and asked us to start straight away.", { date: dateTime(order.agreement.at, lang), version: termsLabel(order.agreement.termsVersion) })}{" "}
              {p.tier === "assisted" ? t("You accepted that you lose the 14-day right to cancel once your guided booking is finished.") : t("You accepted that you lose the 14-day right to cancel once your Blueprint has been delivered.")}
            </p>}
          </article>
        );
      })}
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
