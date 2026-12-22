# The admin area

Open `/admin`. As the owner, leave the email empty and use `ADMIN_PASSWORD` from the server's `.env.local`.

## First-time setup
1. **Settings → Prices**: check what each market pays.
2. **Settings → Business details**: your registered name, address and, if registered, VAT number and rate. They appear on receipts from then on.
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

## How the numbers are counted
- Real money, test-key payments and demo payments are never added together. Real receipts are numbered `TF-YEAR-00001` onwards; test and demo ones have their own series.
- Refunds count against the date of the original payment.
- "Kept" is after refunds and Paystack's fees. Stripe's fees aren't included.
- Rand and euro are shown separately. Only ad spend is converted, using `FX_EUR_ZAR`.
- Visits are page loads, stored as daily totals without cookies or personal data.
- Tag ad links with `?utm_source=meta&utm_campaign=name`, and enter ad spend with the same source name, to see the cost per sale.

## Privacy requests
Customers → the person → Privacy requests: download everything held about them, or erase it. Erasing keeps the name and amount on payment records for tax. Backups are not changed.

## Files
All data is in `DATA_DIR`: `orders.json`, `settings.json`, `staff.json`, `traffic.json`, `activity.jsonl` and `session.key` (deleting `session.key` signs everyone out).
