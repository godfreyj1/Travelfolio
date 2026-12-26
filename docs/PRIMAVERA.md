# Connecting Cegid Primavera

Travelfolio can create an invoice in Primavera for every sale and a credit note for every refund, then keep the numbers. It is written for the Web API of Primavera V10 / Evolution, from Cegid's public documentation read on 22 December 2026. **It hasn't been tried with a real Primavera.** Until the checks below are done, use the daily Excel file.

## What happens
- Once a day has ended in Portugal, the site sends its sales and refunds by itself. It looks every three hours, so nothing has to be scheduled on Render.
- Each sale becomes one document in the general customer's name, with the buyer's name, address, country and tax number on it. The Travelfolio ID goes in `Referencia`.
- If Primavera refuses a document, the reason shows under Admin → Invoices → Primavera and it's tried again on the next run.
- If the connection drops halfway, the document may or may not exist. Travelfolio doesn't send it again until a person has looked in Primavera, because an issued invoice can't be deleted.
- If Primavera's total differs from what was paid, sending switches itself off.
- Sales made while Settings had no VAT number, sales with another country's own VAT, and refunds of sales invoiced another way have to be done by hand. The Primavera list says so.

## Sales in rand, Australian dollars and reais
An invoice in another currency must show the exchange rate, and the taxable value and VAT in euros ([Portuguese accountants' association](https://occ.pt/pt-pt/noticias/fatura-em-moeda-estrangeira)). The law accepts the European Central Bank's latest rate ([CIVA art. 16](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/iva16.aspx), no. 8). Travelfolio takes the last rate published on or before the day of payment, sends it with the document in the sale's currency, and writes the euro amounts in the notes.

We couldn't confirm which way round Primavera writes a rate: rand for 1 euro, or euro for 1 rand. The wrong one would make every such invoice badly wrong, so sales in rand, Australian dollars and reais wait until you choose in Settings. The choice covers all three.

## What we need from Primavera
Ask whoever installed or supports it:

1. **Version and place.** Is it V10 or Evolution, and is it on your own server or in Cegid's cloud? The [Web API](https://developers.ila.cegid.com/en/v10/resources/web-api-en/article/web-api-features/) is a separate module that runs on a Windows web server. For the cloud, ask Cegid whether outside systems can use it.
2. **An address the site can reach.** It must be `https://`. Let only Render's addresses through the firewall: Render → your service → **Connect → Outbound** ([guide](https://render.com/docs/outbound-ip-addresses)). Other Render customers in Frankfurt share them, so the password still matters. A computer that is switched off at night, or only reachable in the office, won't work.
3. **A user only for Travelfolio**, allowed to create sales documents and nothing else.
4. **A test company** next to the real one, with the same codes.
5. **Codes**: document types (`FR`, an invoice that is also the receipt, and `NC`, a credit note), a series only for Travelfolio, a general customer, the payment method, an article for each product, and VAT codes for Portuguese VAT, customers outside the EU and EU businesses. The accountant chooses the legal reason for invoices without VAT; it has to be set on those VAT codes in Primavera.
6. **The ZAR, AUD and BRL currencies** in Primavera, and which way round it writes rates.

## Set up
1. On Render → **Environment** (or in `.env.local`), set these. Never send them in chat.

   | Name | Value |
   | --- | --- |
   | `PRIMAVERA_URL` | Such as `https://erp.example.com/WebApi` |
   | `PRIMAVERA_USERNAME`, `PRIMAVERA_PASSWORD` | The user from point 3 |
   | `PRIMAVERA_COMPANY` | Code of the real company |
   | `PRIMAVERA_TEST_COMPANY` | Code of the test company |
   | `PRIMAVERA_SALES_PATH` | The address for creating a sales document, without the part above. Find it on Primavera's own page `/WebApi/swagger/ui/index`, under Vendas. Probably `Vendas/Docs/CreateDocument`, but Cegid's public pages don't show it |
   | `PRIMAVERA_INSTANCE` | Leave out unless it isn't `Default` |
   | `PRIMAVERA_LINE` | `evolution` (used if left out), `professional` or `executive` |

2. Fill in the codes under **Admin → Settings → Cegid Primavera**. Leave automatic sending off.
3. Make a test payment. The next day, open **Admin → Invoices → Primavera → Test and demo payments** and click **Send one test payment**. It only goes to the test company.
4. Check in the test company, with your accountant:
   - the total, VAT, the reason for no VAT, and the buyer's details, also for a business
   - the ID in the reference, and the notes
   - a credit note: the right sign, and linked to its invoice
   - a sale in rand, one in Australian dollars and one in reais: the euro amounts are right
5. Choose the first day to send, tick **Send finished days automatically**, and save. Invoice earlier sales by hand. From then on, don't also import the Excel files.
