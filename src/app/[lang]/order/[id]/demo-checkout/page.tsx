import Link from "next/link";
import { notFound } from "next/navigation";
import { translator } from "@/i18n";
import { fmt } from "@/lib/currency";
import { asLang, href } from "@/lib/i18n";
import { demoAllowed } from "@/lib/payments";
import { getOrder } from "@/lib/store";

/** Pretend payment page so the full traveller journey can be walked through without a live processor. */
export default async function DemoCheckout(props: PageProps<"/[lang]/order/[id]/demo-checkout">) {
  const { id, lang: l } = await props.params;
  const lang = asLang(l);
  const t = translator(lang);
  const order = await getOrder(id);
  if (!order || !order.fee || order.status !== "awaiting_payment" || !demoAllowed()) notFound();
  const name = order.tier === "assisted" ? t("Travelfolio Assisted Booking") : t("Travelfolio Trip Blueprint");
  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <p className="mb-4 rounded-lg bg-amber-100 px-4 py-2 text-center text-xs font-semibold text-amber-900">{t("DEMO CHECKOUT: no card is charged and no money moves")}</p>
      <div className="card">
        <p className="text-sm text-slate-500">{t("Pay Travelfolio")}</p>
        <p className="text-3xl font-bold">{fmt(order.fee.amount, order.fee.currency, lang)}</p>
        <p className="mb-5 text-sm text-slate-600">{name}</p>
        <label className="label" htmlFor="card">{t("Card number")}</label>
        <input id="card" className="input mb-3" readOnly value="4084 0840 8408 4081" />
        <div className="mb-5 grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="exp">{t("Expiry")}</label><input id="exp" className="input" readOnly value="12 / 30" /></div>
          <div><label className="label" htmlFor="cvv">CVV</label><input id="cvv" className="input" readOnly value="408" /></div>
        </div>
        <a href={`/order/${order.id}/return?mock=1`} className="btn w-full">{t("Pay {amount}", { amount: fmt(order.fee.amount, order.fee.currency, lang) })}</a>
        <Link href={href(lang, `/order/${order.id}`)} className="mt-3 block text-center text-sm text-slate-600 underline">{t("Cancel and go back")}</Link>
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">{t("On the live site this step is Stripe.")}</p>
    </div>
  );
}

/** Reads per-request data (orders); render on demand. */
export const instant = false;
