# The admin area

Open `/admin`. As the owner, leave the email empty and use `ADMIN_PASSWORD` from the server's `.env.local`.

## First-time setup
1. **Settings → Prices**: check what each market pays.
2. **Settings → Business details**: your registered name, address and, if registered, VAT number and rate. The name and address appear on proofs of payment; the VAT rate is used in the invoicing download.
3. **Payment notifications**, so payments count even if the customer closes the page early:
   - Paystack dashboard → Settings → API Keys & Webhooks → Webhook URL: `https://YOUR-DOMAIN/api/webhooks/paystack`. Test and live mode have separate URLs; set both.
   - Stripe dashboard → Webhooks → add a **snapshot** endpoint `https://YOUR-DOMAIN/api/webhooks/stripe` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `refund.created`, `refund.updated` and `refund.failed`. Copy its `whsec_...` secret into `STRIPE_WEBHOOK_SECRET` and restart.
4. **Staff**: add each person with their own account.
5. **Before launch**: remove `ALLOW_MOCK_PAYMENTS` and `DEMO_PAYMENTS`. Settings → Connections should say Demo checkout "Off".

## Who can do what

| | Owner | Finance | Researcher |
| --- | --- | --- | --- |
| See orders | Yes | Yes | Yes |
| Edit and publish Blueprints | Yes | | Yes |
| Payments, refunds, spreadsheets | Yes | Yes | |
| Analytics and ad spend | Yes | Yes | |
| Customer list | Yes | Yes | |
| Erase customers, staff, settings, activity log | Yes | | |

## Refunds
Open the order → Billing → **Refund this payment**. Full and partial refunds work. A full refund closes the customer's Blueprint.

- **Pending**: the payment company accepted it and is working on it.
- **Needs checking**: we lost the connection, so the refund may or may not have happened. Look in the Paystack or Stripe dashboard, then click "It went through" or "It didn't go through". The amount stays reserved until you do, so it can't be sent twice.
- Already refunded in the dashboard? Choose "only record it".

## Invoices
Travelfolio only gives proof of payment. Official invoices come from your certified invoicing system.

1. The customer opens **Request an invoice** (page footer, or the link on their proof of payment) and gives their booking reference (`TRV-...`), the email they booked with, and billing details.
2. The request shows on the overview and under **Invoices → Customer requests**.
3. Click **Download for the invoicing system**. You get a CSV with one row per payment. Each sale is handed over once, unless you tick "Include ones already downloaded".
4. Create the invoices in the invoicing system and email them to the customers from there.
5. Save each invoice number in the list. The customer's proof of payment then says an invoice was issued.

**All sales without an invoice** lists every payment, requested or not. Portuguese VAT law (CIVA article 29) asks for an invoice for every sale even if the customer doesn't ask, so check with your accountant which sales you need to hand over. If you refund a sale after invoicing it, the **Issued** list says a credit note may be needed.

## How the numbers are counted
- Real money, test-key payments and demo payments are never added together. Real proofs of payment are numbered `TF-YEAR-00001` onwards; test and demo ones have their own series.
- Refunds count against the date of the original payment.
- "Kept" is after refunds and Paystack's fees. Stripe's fees aren't included.
- Rand and euro are shown separately. Only ad spend is converted, using `FX_EUR_ZAR`.
- Visits are page loads, stored as daily totals without cookies or personal data.
- Tag ad links with `?utm_source=meta&utm_campaign=name`, and enter ad spend with the same source name, to see the cost per sale.

## Privacy requests
Customers → the person → Privacy requests: download everything held about them, or erase it. Erasing keeps the name and amount on payment records for tax. Backups are not changed.

## Files
All data is in `DATA_DIR`: `orders.json`, `settings.json`, `staff.json`, `traffic.json`, `activity.jsonl` and `session.key` (deleting `session.key` signs everyone out).
