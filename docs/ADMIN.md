# The admin area

Open `/admin`. As the owner, leave the email empty and use `ADMIN_PASSWORD` from the server's `.env.local`.

## First-time setup
1. **Settings → Prices**: check what each market pays.
2. **Settings → Business details**: your registered name and address, shown on proofs of payment. **Settings → VAT**: your VAT number and the rules your accountant confirms, see [VAT.md](VAT.md).
3. **Payment notifications**, so payments count even if the customer closes the page early:
   - Stripe dashboard → Webhooks → add a **snapshot** endpoint `https://YOUR-DOMAIN/api/webhooks/stripe` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `refund.created`, `refund.updated` and `refund.failed`. Copy its `whsec_...` secret into `STRIPE_WEBHOOK_SECRET` and restart.
4. **Email**: set up the mailbox before the first real sale, see [EMAIL.md](EMAIL.md). Without it, customers keep 14 days to cancel after getting their Blueprint.
5. **Staff**: add each person with their own account.
6. **Before launch**: remove `ALLOW_MOCK_PAYMENTS` and `DEMO_PAYMENTS`. Settings → Connections should say Demo checkout "Off".

## Who can do what

| | Owner | Finance | Trip support | Call centre |
| --- | --- | --- | --- | --- |
| See orders | Yes | Yes | Yes | |
| Edit and publish Blueprints | Yes | | Yes | |
| Payments, refunds, spreadsheets | Yes | Yes | | |
| Analytics and ad spend | Yes | Yes | | |
| Customer list | Yes | Yes | | |
| Erase customers, staff, settings, activity log | Yes | | | |
| Assisted bookings: take, call, record | Yes | | | Yes |

## Assisted bookings
Call centre agents get their own accounts with the **Call centre** role. They take bookings from **Assisted**, call the customer and record the result. Contract, privacy and VAT points to settle first: [CALL-CENTRE.md](CALL-CENTRE.md).

## Refunds
Open the order → Billing → **Refund this payment**. Full and partial refunds work. A full refund closes the customer's Blueprint.

- **Pending**: the payment company accepted it and is working on it.
- **Needs checking**: we lost the connection, so the refund may or may not have happened. Look in the Stripe dashboard, then click "It went through" or "It didn't go through". The amount stays reserved until you do, so it can't be sent twice.
- Already refunded in the dashboard? Choose "only record it".

## Cancellations
Customers can cancel on the site within 14 days (**Cancel a purchase** in the page footer). The overview then shows how much to refund and by when. Open the order and refund that amount under Billing. The site emails the customer a confirmation of the notice, not of the refund. A customer who declines a trade-off shows up the same way, with a full refund.

## Invoices
Travelfolio only gives proof of payment. Every sale is invoiced by your certified invoicing system, from the daily sales it gets from Travelfolio.

- **Daily sales**: each day's sales and refunds, and whether they've been handed over. Download the Excel file here, or connect Cegid Primavera ([PRIMAVERA.md](PRIMAVERA.md)). The overview warns you about finished days that haven't been handed over.
- **No number yet**: sales without an invoice number and refunds without a credit note number. A connected system fills these in; otherwise type them.
- **Customer requests**: customers who want their invoice sent to them. They ask through **Request an invoice** in the page footer, with their booking reference (`TRV-...`) and email. Send it from the invoicing system, then click "I've sent it".

Customers can add a company name and tax number at checkout. If they ask for changes after the day has ended, the request says the invoice may need correcting.

## Flights
**Flights** shows how many Duffel searches this month used and our limit, and any test bookings: [FLIGHT-BOOKING.md](FLIGHT-BOOKING.md).

## VAT
Each sale gets its VAT from the customer's country, with the proof kept on the order page. Sales marked **needs checking** appear on the overview; settle them before the day ends in Portugal, or the invoice may need correcting. Rules and open questions: [VAT.md](VAT.md).

## How the numbers are counted
- Real money, test-key payments and demo payments are never added together. Real proofs of payment are numbered `TF-YEAR-00001` onwards; test and demo ones have their own series.
- Refunds count against the date of the original payment.
- "Kept" is after refunds but before Stripe's fees, which are in the Stripe dashboard.
- Rand, euro, Australian dollars and reais are shown separately. Ad spend and the euro columns under Analytics are converted, using the European Central Bank's latest rate, or `FX_EUR_ZAR`, `FX_EUR_AUD` and `FX_EUR_BRL` when they are set.
- Visits are page loads, stored as daily totals without cookies or personal data. A visit's market comes from the country of the visitor's internet address, which is looked up on our server and not kept. For checks and sales it's the country the trip starts from.
- **Results at each price** counts the budget checks that showed a price and the sales that paid it. Change prices under Settings; the old and new price then get their own rows. Pick your own dates at the top of Analytics to compare periods. Visits per market and checks per price are counted since 26 December 2026; earlier ones can't be split.
- Tag ad links with `?utm_source=meta&utm_campaign=name`, and enter ad spend with the same source name, to see the cost per sale.

## Privacy requests
Customers → the person → Privacy requests: download everything held about them, or erase it. Erasing keeps the name, amount and proof of country on payment records for tax. Backups are not changed.

## Files
All data is in `DATA_DIR`: `orders.json`, `settings.json`, `staff.json`, `traffic.json`, `invoicing-exports.json`, `flight-bookings.json`, `duffel-searches.json`, `activity.jsonl` and `session.key` (deleting `session.key` signs everyone out).
