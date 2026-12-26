# VAT by customer location

How Travelfolio decides VAT for each sale and keeps the proof. The rules were read on 22 December 2026. This is not tax advice: have a Portuguese accountant confirm the choices in **Admin → Settings → VAT** before launch.

## What happens on each sale
1. The customer chooses the country they live in. A business also gives its tax number.
2. We record up to three proofs: the billing address given to Stripe, the country of the internet address, and the country of the card.
3. If two of the three match the customer's country, that country is proven.
4. The sale gets its VAT:

| Customer | VAT |
| --- | --- |
| In Portugal | Portuguese rate |
| Outside the EU, proven | None. A country listed under "Countries whose own VAT you charge" gets that country's rate |
| EU business, VAT number valid in VIES | None (reverse charge) |
| Private customer in another EU country | Portuguese rate. For an electronic service, their country's rate if you list it |
| Not proven, or VAT number not confirmed | Portuguese rate, and flagged **needs checking** |

The price includes VAT, so the customer pays the same amount either way. While Settings has no Portuguese VAT number, every sale is recorded without VAT.

Staff with billing access see the decision and proof on the order page and can change it with a reason. After the sale's day has closed (Portuguese time), a change also means correcting the invoice in the invoicing system.

Demo payments pretend the address and card match. Paystack payments, if switched on, don't give an address or card country, so they always need checking unless the customer is in Portugal.

## Questions for the accountant
1. **Which rule covers each product outside the EU?** Two rules can remove Portuguese VAT for private customers outside the EU: one for electronic services, and one for consultancy, data processing and information ([CIVA art. 6](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/iva6.aspx), no. 9 and no. 11). We found no ruling on a paid trip plan.
2. **Are both products electronic services?** On 22 December 2026 the accountant suggested treating both as electronic services for now, including Assisted Booking, so both are ticked in Settings. The definition is "essentially automated and involving minimal human intervention" ([Regulation 282/2011](https://eur-lex.europa.eu/eli/reg_impl/2011/282/2020-01-01/eng), art. 7). The Blueprint is built and checked by the platform. Assisted Booking includes a call from an agent, so ask the accountant to confirm it in writing before launch. If the answer changes, untick it under **Settings → VAT**; new sales then follow the new choice.
3. **Private customers in other EU countries.** For electronic services, their country's VAT applies once cross-border sales pass €10,000 a year; below that, Portuguese VAT can be used ([Irish Revenue's explanation of the EU rule](https://www.revenue.ie/en/tax-professionals/tdm/value-added-tax/part03-taxable-transactions-goods-ica-services/Services/telecommunications-broadcasting-and-electronic-tbe-services.pdf)). Travelfolio doesn't track that limit for you. With both products treated as electronic services, sales of both count.
4. **Does the call centre change anything?** See the VAT section of [CALL-CENTRE.md](CALL-CENTRE.md).
5. **Is the small business exemption relevant?** It covers yearly turnover up to €15,000 in Portugal, with conditions such as no exports ([CIVA art. 53](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/artigo-53-o-do-civa.aspx)).
6. **Which wording and code** goes on invoices without VAT? The invoicing system adds it, using "VAT treatment" from the daily export.

## Australia (GST)
Read on 23 December 2026 from the [Australian Taxation Office](https://www.ato.gov.au/businesses-and-organisations/international-tax-for-business/gst-for-non-resident-businesses/how-australian-gst-works). Confirm it with an accountant who knows Australian tax.
- A business outside Australia must register for GST once its yearly turnover from sales connected with Australia reaches A$75,000. Digital products and services sold to Australian consumers count.
- GST is 10%, so one eleventh of the price. Prices shown to consumers must include it ([ACCC](https://www.accc.gov.au/business/pricing/price-displays)), so the A$ prices stay the same and we keep less.
- There is a simplified registration for sellers abroad who don't need to claim GST back.
- Before the limit is reached, register, then add `AU 10` and the number under **Admin → Settings → VAT → Countries whose own VAT you charge**. Nothing in Travelfolio warns you when the limit is near: check the Australia figures in Analytics each month. Invoices for these sales have to be made by hand, as with any other country's own VAT ([PRIMAVERA.md](PRIMAVERA.md)).

## Brazil (CBS and IBS)
Read on 26 December 2026. **Ask an accountant who knows Brazilian tax before selling there: the rules are changing and the sources disagree.**
- Brazil is replacing its sales taxes with two new ones, CBS and IBS. A court-approved agreement of 21 December 2026 moved the start of collection from 1 January to 1 March 2027; the full court still has to confirm it ([Central do Varejo](https://centraldovarejo.com.br/toffoli-homologa-acordo-e-adia-para-marco-a-cobranca-da-cbs-e-do-ibs/)).
- [Complementary Law 214/2025](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm), articles 21 and 23, tells suppliers abroad to register in some cases. If they don't, the tax is held back when the money leaves Brazil.
- One guide says suppliers of digital services abroad must register **from the first sale, with no minimum** ([VATCalc](https://www.vatcalc.com/brazil/brazil-vat-non-resident-digital-services-providers-marketplaces-2026/)). Another says it is still unclear who must register and how ([Anrok, 23 December 2026](https://www.anrok.com/resources/brazil-cbs-ibs-non-resident-outlook)).
- The expected rate in 2027 is about 10.5% (Anrok), rising until 2033. Prices include it, so the R$ prices would stay the same and we would keep less.
- Once registered, add `BR`, the rate and the number under **Admin → Settings → VAT → Countries whose own VAT you charge**. Invoices for these sales have to be made by hand ([PRIMAVERA.md](PRIMAVERA.md)).
- Ask too about taxes that apply before March 2027, and who pays them.
- **IOF** is separate: a 3.5% tax that the customer's bank or card company adds to payments abroad. We don't collect it.

## Proof
The list of proofs and the "two that agree" rule come from arts. 24b and 24f of Regulation 282/2011. They are written for electronic services; we use them for every sale. For businesses outside the EU, art. 18 asks for a certificate from their tax authority or their business number plus reasonable checks. Travelfolio stores the number but can't check it.

## Privacy
- The internet address is looked up in a file on the server, so it isn't sent to anyone. That file comes with the `@ip-location-db/geo-whois-asn-country-mmdb` package; run `npm update @ip-location-db/geo-whois-asn-country-mmdb` every few months. Lookups are good but not perfect.
- EU VAT numbers are sent to the EU's VIES service.
- Proof is kept for 10 full calendar years after the sale, matching [CIVA art. 52](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/iva52.aspx), then deleted. Settings can change this. Erasing a customer keeps the proof on paid sales.
- For checkouts nobody paid, it's deleted after 7 days.
- Deletion runs with each new payment and each automatic daily export.
- The daily export has the proof's countries and the billing address, but not the internet address.
