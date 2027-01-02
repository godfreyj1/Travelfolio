import { CURRENCIES } from "@/lib/currency";
import { saveFees, sendTestMail, savePrimavera, saveSeller, saveVat } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requirePage } from "@/lib/admin";
import { publicUrl } from "@/lib/http";
import { mailProblem } from "@/lib/mail";
import { demoAllowed, modeOf, paystackOn } from "@/lib/payments";
import { apiKeyReady } from "@/lib/invoicing";
import { connectionProblem } from "@/lib/primavera-client";
import { freeLimit, ignavOn, ignavUsed } from "@/lib/providers/ignav";
import { storageProblem } from "@/lib/storage";
import { getSettings, MARKET_LABEL } from "@/lib/settings";

const FEES = [["short", "Blueprint, up to 7 days"], ["long", "Blueprint, 8 days or more"], ["assisted", "Assisted Booking"]] as const;

export default async function SettingsPage() {
  await requirePage("manage");
  const s = await getSettings();
  const base = publicUrl() || "https://your-domain";
  const set = (k: string) => Boolean(process.env[k]);
  const keyState = (on: boolean, p: "paystack" | "stripe") => (on ? (modeOf(p) === "live" ? "Connected, live: real money" : "Connected, test mode: no real money") : "Not connected");
  const lost = await storageProblem();
  const status: Array<[string, string]> = [
    ["Order storage", lost ?? "OK, kept when the site is updated"],
    [paystackOn() ? "Stripe (EUR, AUD and BRL)" : "Stripe (EUR, ZAR, AUD and BRL)", keyState(Boolean(process.env.STRIPE_SECRET_KEY?.trim()), "stripe")],
    ...(paystackOn() ? [["Paystack (ZAR)", keyState(true, "paystack")] as [string, string]] : []),
    ["Demo checkout", demoAllowed() ? "On: anyone can get a Blueprint without paying. Switch it off before launch" : "Off"],
    ignavOn()
      ? ["Live flight prices (Ignav)", `On. ${await ignavUsed()} requests this month; free checks use estimates from ${freeLimit()}, paid Blueprints always get live prices`]
      : ["Live flight prices (Duffel)", `${set("DUFFEL_ACCESS_TOKEN") ? "Connected" : "Not connected, using estimates"}${set("IGNAV_API_KEY") ? ". Ignav's key is saved, but Ignav is off" : ""}`],
    ["Transfers (Google Maps)", set("GOOGLE_MAPS_API_KEY") ? "Connected" : "Not connected, using estimates"],
    ["AI itinerary (Claude)", set("ANTHROPIC_API_KEY") ? "Connected" : "Not connected, using a basic plan"],
    ["Invoicing connection (API)", apiKeyReady() ? "On" : "Off: INVOICING_API_KEY isn't set. Excel downloads still work"],
    ["Cegid Primavera", connectionProblem(true) ?? (s.primavera.on ? "On" : "Ready, but sending is off")],
    ["Email to customers", mailProblem() ? `Off: ${mailProblem()}. Customers get no confirmation, so they can cancel for 14 days` : "Set up. Send a test below"],
    ["Public address", publicUrl() ? base : "PUBLIC_BASE_URL isn't set"],
    ["Google and other search engines", /\.onrender\.com$/.test(publicUrl()) ? "Hidden while the site uses its Render address. Add your domain and set PUBLIC_BASE_URL to appear in search" : publicUrl() ? "Allowed on the public address" : "PUBLIC_BASE_URL isn't set"],
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="card">
        <h2 className="mb-1 font-semibold">Prices</h2>
        <p className="mb-4 text-sm text-slate-600">What customers pay, including any VAT. Changes show on the site straight away; checkouts already open keep the old price.</p>
        <ActionForm action={saveFees} submit="Save prices">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {CURRENCIES.map((c) => (
              <fieldset key={c} className="space-y-3"><legend className="mb-2 text-sm font-semibold">{MARKET_LABEL[c]} ({c})</legend>
                {FEES.map(([k, name]) => <div key={k}><label className="label" htmlFor={`${c}.${k}`}>{name}</label><input id={`${c}.${k}`} name={`${c}.${k}`} inputMode="decimal" defaultValue={s.fees[c][k]} className="input" required /></div>)}
              </fieldset>
            ))}
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="sellAssisted" defaultChecked={s.sellAssisted} className="mt-1" /> <span><b>Sell Assisted Booking</b><br />Tick this once the call centre agreement is signed. While it&apos;s off, the site doesn&apos;t offer it. Bookings already sold carry on as normal.</span></label>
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
            {([["automated", "Treated as an electronic service", s.vat.automated, "Private customers in other EU countries may owe their own country's VAT."], ["outside", "No Portuguese VAT for customers proven to be outside the EU", s.vat.outsideEu, "Untick a product if your accountant says Portuguese VAT applies to it anyway."]] as const).map(([k, title, on, help]) => (
              <fieldset key={k} className="space-y-2 text-sm"><legend className="label">{title}</legend>
                {(["blueprint", "assisted"] as const).map((t) => <label key={t} className="flex items-center gap-2"><input type="checkbox" name={`${k}.${t}`} defaultChecked={on[t]} /> {t === "blueprint" ? "Trip Blueprint" : "Assisted Booking"}</label>)}
                <p className="text-xs text-slate-500">{help}</p>
              </fieldset>
            ))}
            <div><label className="label" htmlFor="countries">Countries whose own VAT you charge</label><textarea id="countries" name="countries" rows={4} className="input font-mono" placeholder={"ZA 15 your-VAT-number\nES 21"} defaultValue={s.vat.countries.map((c) => [c.country, c.rate, c.number].filter((x) => x !== undefined).join(" ")).join("\n")} />
              <p className="mt-1 text-xs text-slate-500">One per line: country code, rate, and your VAT number there if you have one. Leave empty until you&apos;re registered in South Africa, Australia (AU 10) or Brazil, or use the EU&apos;s One Stop Shop. EU countries here only apply to electronic services.</p></div>
            <div><label className="label" htmlFor="keepYears">Years to keep proof of the customer&apos;s country</label><input id="keepYears" name="keepYears" inputMode="numeric" defaultValue={s.vat.keepYears} className="input" required /><p className="mt-1 text-xs text-slate-500">Full calendar years after the sale. Then it&apos;s deleted automatically.</p></div>
          </div>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="mb-1 font-semibold">Cegid Primavera</h2>
        <p className="mb-4 max-w-3xl text-sm text-slate-600">Creates an invoice in Primavera for each sale and a credit note for each refund, once the day has ended. Use the codes from your own Primavera; whoever set it up can give you them. Send test payments first, from Invoices. Setup is in docs/PRIMAVERA.md.</p>
        <ActionForm action={savePrimavera} submit="Save Primavera">
          <div className="grid gap-4 md:grid-cols-3">
            {([["saleType", "Document type for sales", "FR is an invoice that is also the receipt"], ["refundType", "Document type for refunds", "NC is a credit note"], ["series", "Series", ""], ["customer", "General customer", "The buyer's name goes on each invoice"], ["payment", "Payment method", "Can stay empty"], ["blueprint", "Trip Blueprint article", ""], ["assisted", "Assisted Booking article", ""]] as const).map(([k, name, help]) => (
              <div key={k}><label className="label" htmlFor={`p.${k}`}>{name}</label><input id={`p.${k}`} name={k} defaultValue={s.primavera[k]} className="input" />{help && <p className="mt-1 text-xs text-slate-500">{help}</p>}</div>
            ))}
            {([["portugal", "VAT code: Portuguese VAT"], ["outside_eu", "VAT code: customer outside the EU"], ["eu_business", "VAT code: EU business"]] as const).map(([k, name]) => (
              <div key={k}><label className="label" htmlFor={`p.vat.${k}`}>{name}</label><input id={`p.vat.${k}`} name={`vat.${k}`} defaultValue={s.primavera.vatCodes[k]} className="input" /></div>
            ))}
            <div><label className="label" htmlFor="p.rand">Sales in rand, Australian dollars and reais</label>
              <select id="p.rand" name="rand" defaultValue={s.primavera.rand} className="input"><option value="wait">Don&apos;t send yet</option><option value="rand_per_euro">Send, rate as rand, dollars or reais for 1 euro</option><option value="euro_per_rand">Send, rate as euro for 1 rand, dollar or real</option></select>
              <p className="mt-1 text-xs text-slate-500">Check in Primavera&apos;s currency table which way round it writes rates.</p></div>
            <div><label className="label" htmlFor="p.from">First day to send</label><input id="p.from" name="from" type="date" defaultValue={s.primavera.from} className="input" /><p className="mt-1 text-xs text-slate-500">Invoice earlier sales by hand.</p></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="on" defaultChecked={s.primavera.on} /> Send finished days automatically</label>
        </ActionForm>
      </section>

      <section className="card text-sm">
        <h2 className="mb-3 font-semibold">Connections</h2>
        <dl className="grid gap-x-6 gap-y-2 md:grid-cols-[220px_1fr]">{status.map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-600">{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="mt-4 text-slate-600">Keys are set in <code>.env.local</code> on the server and are never shown here.</p>
        {!mailProblem() && <ActionForm action={sendTestMail} submit="Send a test email" variant="btn-ghost" className="mt-5 flex flex-wrap items-end gap-3">
          <div><label className="label" htmlFor="testTo">Send a test email to</label><input id="testTo" name="to" type="email" className="input" required /></div>
        </ActionForm>}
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
