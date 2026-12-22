# Assisted Booking through the South African call centre

**It isn't on sale yet**, because the agreement isn't signed. To start selling it: **Admin → Settings → Prices → Sell Assisted Booking**. Turning it off again doesn't affect bookings already sold.

Rules were read on 22 December 2026. This isn't legal or tax advice: have a lawyer and your accountant confirm it.

## How it works
1. A customer who buys Assisted Booking gives a phone number and the best time to call.
2. Once their Blueprint is published, the booking appears under **Admin → Assisted**, without their name or number.
3. An agent takes it. Only that agent and the owner can then see the name, number, country and plan.
4. The agent calls and guides the customer, who books and pays on each supplier's own site.
5. The agent records each call. **Finished** closes the booking and hides the details again. Bookings still open 24 hours after the Blueprint was ready show on the overview.

Agents can't see emails, passport nationality, customer notes, payments, VAT or other orders. Opening a customer's details is logged under Activity. Phone numbers and call notes are deleted 180 days after a booking is finished; this runs with each new payment and each automatic daily export.

## Rules for agents
- Never ask for, listen to or write down card numbers, security codes, passwords or one-time PINs.
- Never book, pay or sign in for a customer, and never take money for travel. Travelfolio doesn't hold travel money.
- Give the booking reference at the start of the call. A worried customer can check it on their Travelfolio page.
- Don't write passport numbers or health details in notes. The site refuses notes that look like they contain a card number.

## Set up
1. Sign the contract below before giving anyone access.
2. **Admin → Staff**: add one account per agent with the **Call centre** role. Never share accounts. Switch an agent off the day they leave.
3. Recommended: ask the call centre for its fixed internet addresses and set `CALL_CENTRE_IPS=1.2.3.4,5.6.7.8` in `.env.local`, then restart. Agent accounts then only work from there. There is no two-step sign-in yet, so this matters.
4. Try it with a demo payment. Agents see these marked "Test".

## Privacy: what must be in place
- **Agents seeing EU customers' data on a screen in South Africa is a data transfer**, even if nothing is copied ([EDPB Guidelines 05/2021](https://edpb.europa.eu/system/files/2023-02/edpb_guidelines_05-2021_interplay_between_the_application_of_art3-chapter_v_of_the_gdpr_v2_en_0.pdf), section 2.2 and example 11).
- **South Africa has no EU adequacy decision** ([European Commission list](https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/adequacy-decisions_en)), so a safeguard is needed.
- **Sign the EU's standard contractual clauses, Module 2**, between the Portuguese company and the call centre. They already include the GDPR's processor terms, so no separate data processing agreement is needed. Both sides must first assess whether South African law stops the call centre from keeping to them ([Commission Q&A](https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/new-standard-contractual-clauses-questions-and-answers-overview_en)).
- **POPIA** also applies to the call centre. It requires a written contract covering security (section 21). Ask the lawyer whether the clauses above are enough.
- **Call recording**: decide with the lawyer. If calls are recorded, tell customers at the start, and stop recording if card details come up. The site doesn't record calls.
- The Privacy Policy tells customers that the call centre gets no access to their details until the clauses are signed. **Don't create agent accounts before then.** See [LEGAL.md](LEGAL.md).

## VAT and tax: questions for the accountant
- **The customer's VAT**: we don't expect the call centre to change it, because the customer still buys from the Portuguese company. For now it's treated as an electronic service, as the accountant suggested on 22 December 2026. Because a person makes the call, get that confirmed in writing. If it isn't one, it's only free of Portuguese VAT for private customers outside the EU if it counts as one of the other [listed services](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/iva6.aspx), such as consultancy or information. If it doesn't, untick Assisted Booking under **Settings → VAT** and those customers are charged Portuguese VAT.
- **The call centre's invoices**: when a Portuguese business buys services from a supplier with no establishment in Portugal, the business itself accounts for the VAT ([CIVA art. 2(1)(e)](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/iva2.aspx)). Ask whether you can deduct it.
- **Presence in South Africa**: ask whether a call centre working for you there could create a taxable presence, for VAT or company tax. An independent company with many clients is less likely to than one that works only for you or makes contracts in your name, but this depends on the facts.
