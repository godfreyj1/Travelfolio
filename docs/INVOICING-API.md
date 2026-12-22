# Handing sales to the invoicing system

Travelfolio issues proof of payment only. Every sale is invoiced by your certified invoicing system, which gets each day's sales and refunds from Travelfolio. Nothing here depends on a particular vendor.

Days follow Portuguese time. A day can be fetched once it has ended. Its sales and refunds don't change afterwards, so fetching it again is safe. A payment we learn about late goes into the day we learned of it, with the real payment date in "Paid on".

## By hand
Admin → Invoices → Daily sales → **Download**. You get an Excel file with a **Sales** sheet and a **Refunds** sheet.

## Automatic Excel file on your own server
Not for Render, where scheduled jobs can't reach the disk. There, use the download above or the API below.

1. Add a key to `/opt/travelfolio/app/.env.local` and restart the site:
   ```bash
   echo "INVOICING_API_KEY=$(openssl rand -hex 32)" | sudo -u travelfolio tee -a /opt/travelfolio/app/.env.local > /dev/null
   sudo systemctl restart travelfolio
   ```
2. Run the export every night at 01:10 server time (UTC on most servers):
   ```bash
   echo '10 1 * * * travelfolio /opt/travelfolio/app/scripts/daily-export.sh' | sudo tee /etc/cron.d/travelfolio-export
   ```
Files are saved in `/var/lib/travelfolio/exports`. The script also catches up on missed days, up to a week back. The files hold customer details, so keep them private.

## API
Send the key as `Authorization: Bearer <INVOICING_API_KEY>`. Anyone with the key can read customer names, emails and tax numbers, so share it only with the invoicing connection.

### `GET /api/v1/sales/daily`
| Option | Meaning |
| --- | --- |
| `date=2027-01-31` | The day. Yesterday if left out |
| `format=xlsx` | Excel instead of JSON |
| `test=1` | Test and demo payments instead of real ones |

```json
{
  "date": "2027-01-31", "timeZone": "Europe/Lisbon", "test": false,
  "sales": [{
    "id": "TF-2027-00012", "bookingReference": "TRV-7K4M9Q", "paidOn": "2027-01-31", "description": "Travelfolio Trip Blueprint",
    "quantity": 1, "currency": "EUR", "total": 49, "vatRate": 23, "net": 39.84, "vat": 9.16,
    "customerName": "Example Lda", "customerEmail": "customer@example.com", "customerTaxNumber": "", "customerAddress": "", "customerCountry": "PT", "customerIsBusiness": false,
    "vatTreatment": "portugal", "vatReason": "Customer in Portugal.", "vatNeedsChecking": false,
    "addressCountry": "PT", "internetCountry": "PT", "cardCountry": "PT", "euVatNumberCheck": "",
    "paymentCompany": "stripe", "paymentReference": "cs_..."
  }],
  "refunds": [{
    "id": "tfr-...", "saleId": "TF-2027-00003", "bookingReference": "TRV-F882TQ", "refundedOn": "2027-01-31",
    "currency": "EUR", "total": 29, "vatRate": 23, "net": 23.58, "vat": 5.42, "vatTreatment": "portugal", "reason": "No trip fits the budget"
  }]
}
```
`vatTreatment` is `portugal`, `country` (the customer's country's VAT), `eu_business` (reverse charge), `outside_eu` or `not_registered`. `vatNeedsChecking` means the customer's country wasn't proven, so Portuguese VAT was used. See [VAT.md](VAT.md). Use `id` to avoid invoicing the same line twice.

### `POST /api/v1/sales/numbers`
Saves the invoice number for a sale, or the credit note number for a refund:
```json
{ "items": [{ "id": "TF-2027-00012", "number": "FT 2027/12" }] }
```
The answer says how many were saved and lists any that weren't.

## Connecting the chosen system
Most invoicing systems expect data to be sent to them in their own format. Once one is chosen, a small connector reads the daily sales, creates the invoices there, and sends the numbers back.
