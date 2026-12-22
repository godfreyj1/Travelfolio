import { saveFees, saveSeller, saveVat } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requirePage } from "@/lib/admin";
import { demoAllowed, modeOf, paystackOn } from "@/lib/payments";
import { apiKeyReady } from "@/lib/invoicing";
import { getSettings, MARKET_LABEL } from "@/lib/settings";

const FEES = [["short", "Blueprint, up to 7 days"], ["long", "Blueprint, 8 days or more"], ["assisted", "Assisted Booking"]] as const;

export default async function SettingsPage() {
  await requirePage("manage");
  const s = await getSettings();
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, "") ?? "https://your-domain";
  const set = (k: string) => Boolean(process.env[k]);
  const keyState = (on: boolean, p: "paystack" | "stripe") => (on ? (modeOf(p) === "live" ? "Connected, live: real money" : "Connected, test mode: no real money") : "Not connected");
  const status: Array<[string, string]> = [
    [paystackOn() ? "Stripe (EUR)" : "Stripe (EUR and ZAR)", keyState(set("STRIPE_SECRET_KEY"), "stripe")],
    ...(paystackOn() ? [["Paystack (ZAR)", keyState(true, "paystack")] as [string, string]] : []),
    ["Demo checkout", demoAllowed() ? "On: anyone can get a Blueprint without paying. Switch it off before launch" : "Off"],
    ["Live flight prices (Duffel)", set("DUFFEL_ACCESS_TOKEN") ? "Connected" : "Not connected, using estimates"],
    ["Transfers (Google Maps)", set("GOOGLE_MAPS_API_KEY") ? "Connected" : "Not connected, using estimates"],
    ["AI itinerary (Claude)", set("ANTHROPIC_API_KEY") ? "Connected" : "Not connected, using a basic plan"],
    ["Invoicing connection (API)", apiKeyReady() ? "On" : "Off: INVOICING_API_KEY isn't set. Excel downloads still work"],
    ["Public address", set("PUBLIC_BASE_URL") ? base : "PUBLIC_BASE_URL isn't set"],
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="card">
        <h2 className="mb-1 font-semibold">Prices</h2>
        <p className="mb-4 text-sm text-slate-600">What customers pay, including any VAT. Changes show on the site straight away; checkouts already open keep the old price.</p>
        <ActionForm action={saveFees} submit="Save prices">
          <div className="grid gap-4 md:grid-cols-2">
            {(["ZAR", "EUR"] as const).map((c) => (
              <fieldset key={c} className="space-y-3"><legend className="mb-2 text-sm font-semibold">{MARKET_LABEL[c]} ({c})</legend>
                {FEES.map(([k, name]) => <div key={k}><label className="label" htmlFor={`${c}.${k}`}>{name}</label><input id={`${c}.${k}`} name={`${c}.${k}`} inputMode="decimal" defaultValue={s.fees[c][k]} className="input" required /></div>)}
              </fieldset>
            ))}
          </div>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="mb-1 font-semibold">Business details</h2>
        <p className="mb-4 text-sm text-slate-600">The name and address appear on proofs of payment.</p>
        <ActionForm action={saveSeller} submit="Save details">
          <div className="grid gap-3 md:grid-cols-2">
            <div><label className="label" htmlFor="legalName">Registered business name</label><input id="legalName" name="legalName" defaultValue={s.seller.legalName} className="input" /></div>
            <div><label className="label" htmlFor="regNo">Company registration number</label><input id="regNo" name="regNo" defaultValue={s.seller.regNo} className="input" /></div>
            <div><label className="label" htmlFor="address">Address</label><input id="address" name="address" defaultValue={s.seller.address} className="input" /></div>
            <div><label className="label" htmlFor="email">Billing email</label><input id="email" name="email" type="email" defaultValue={s.seller.email} className="input" /></div>
          </div>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="mb-1 font-semibold">VAT</h2>
        <p className="mb-4 max-w-3xl text-sm text-slate-600">Each sale gets its VAT from where the customer is. If two proofs don&apos;t agree with the country they gave, Portuguese VAT is charged and the sale is flagged for you. Confirm these choices with your accountant before launch.</p>
        <ActionForm action={saveVat} submit="Save VAT">
          <div className="grid gap-4 md:grid-cols-2">
            <div><label className="label" htmlFor="number">Portuguese VAT number (NIF)</label><input id="number" name="number" defaultValue={s.vat.number} className="input" /><p className="mt-1 text-xs text-slate-500">Leave empty while the company doesn&apos;t charge VAT. Every sale is then recorded without VAT.</p></div>
            <div><label className="label" htmlFor="rate">Portuguese VAT rate (%)</label><input id="rate" name="rate" inputMode="decimal" defaultValue={s.vat.rate} className="input" required /></div>
            {([["automated", "Delivered fully automatically, with no person involved", s.vat.automated, "Then EU rules treat it as an electronic service, and private customers in other EU countries may owe their own country's VAT."], ["outside", "No Portuguese VAT for customers proven to be outside the EU", s.vat.outsideEu, "Untick a product if your accountant says Portuguese VAT applies to it anyway."]] as const).map(([k, title, on, help]) => (
              <fieldset key={k} className="space-y-2 text-sm"><legend className="label">{title}</legend>
                {(["blueprint", "assisted"] as const).map((t) => <label key={t} className="flex items-center gap-2"><input type="checkbox" name={`${k}.${t}`} defaultChecked={on[t]} /> {t === "blueprint" ? "Trip Blueprint" : "Assisted Booking"}</label>)}
                <p className="text-xs text-slate-500">{help}</p>
              </fieldset>
            ))}
            <div><label className="label" htmlFor="countries">Countries whose own VAT you charge</label><textarea id="countries" name="countries" rows={4} className="input font-mono" placeholder={"ZA 15 your-VAT-number\nES 21"} defaultValue={s.vat.countries.map((c) => [c.country, c.rate, c.number].filter((x) => x !== undefined).join(" ")).join("\n")} />
              <p className="mt-1 text-xs text-slate-500">One per line: country code, rate, and your VAT number there if you have one. Leave empty until you&apos;re registered in South Africa or use the EU&apos;s One Stop Shop. EU countries here only apply to fully automated products.</p></div>
            <div><label className="label" htmlFor="keepYears">Years to keep proof of the customer&apos;s country</label><input id="keepYears" name="keepYears" inputMode="numeric" defaultValue={s.vat.keepYears} className="input" required /><p className="mt-1 text-xs text-slate-500">Full calendar years after the sale. Then it&apos;s deleted automatically.</p></div>
          </div>
        </ActionForm>
      </section>

      <section className="card text-sm">
        <h2 className="mb-3 font-semibold">Connections</h2>
        <dl className="grid gap-x-6 gap-y-2 md:grid-cols-[220px_1fr]">{status.map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-600">{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="mt-4 text-slate-600">Keys are set in <code>.env.local</code> on the server and are never shown here.</p>
        <h3 className="mt-5 mb-2 font-semibold">Payment notifications (webhooks)</h3>
        <p className="mb-2 text-slate-600">These record a payment even if the customer closes the page before returning to the site.</p>
        {paystackOn() && <p><b>Paystack:</b> paste <code className="break-all">{base}/api/webhooks/paystack</code> into Settings, API Keys &amp; Webhooks.</p>}
        <p className="mt-1"><b>Stripe:</b> add <code className="break-all">{base}/api/webhooks/stripe</code> as a snapshot webhook endpoint, then set STRIPE_WEBHOOK_SECRET. {set("STRIPE_WEBHOOK_SECRET") ? "The secret is set." : "The secret isn't set yet."}</p>
      </section>
    </div>
  );
}

/** Reads per-request data (cookies, settings); render on demand. */
export const instant = false;
