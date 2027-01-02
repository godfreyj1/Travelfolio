# Legal pages

`/privacy`, `/terms` and `/cookies`, and the same under `/pt` and `/br`. This isn't legal advice: lawyers for Portugal, South Africa, Australia and Brazil have to approve the text before launch.

## Changing the text
- The text is in `src/content/legal/en.ts` and `pt.ts`. Change both; a test checks that they have the same sections.
- Change `LEGAL_VERSION` in `src/content/legal/types.ts` each time. It is the date shown on the pages, and it is stored with each customer's agreement at checkout.
- Once the lawyers approve, set `LAWYER_APPROVED` to `true` in the same file. That removes the draft notice.
- Company details are in `src/lib/company.ts`.
- When the code starts to collect, keep or share something else, or sets a new cookie, change the text in the same pull request.

## Must be true before launch
1. The EU's standard contractual clauses with the call centre are signed before any agent gets an account ([CALL-CENTRE.md](CALL-CENTRE.md)).
2. The company is registered at livroreclamacoes.pt, which Portuguese law requires. It wasn't on 22 December 2026, so the link is hidden. Once it is, set `complaintsBook` to `true` in `src/lib/company.ts`: the link then appears in the footer and terms.
3. The mailbox info@travelfolio.agency works, and someone reads it every day. Privacy requests must be answered within one month, and cancellations refunded within 14 days.
4. The data terms of Render, Stripe, Anthropic, Duffel and Google are accepted, and kept on file.
5. The Information Officer for South Africa is registered with the Information Regulator, if the lawyer confirms POPIA applies.

## The 14 days to cancel
- **It ends early only if** the customer ticked the box at checkout, our confirmation email was sent, and the Blueprint was delivered after that ([Decreto-Lei 24/2014](https://www.fd.ulisboa.pt/wp-content/uploads/2023/03/Decreto-Lei-24-2014-contratos-celebrados-a-distancia-e-fora-do-estabelecimento-comercial.pdf), arts. 6, 15 and 17). The site enforces that order (`src/lib/deliver.ts`): it holds a finished Blueprint until the mail server has accepted the confirmation. **So set up email first: [EMAIL.md](EMAIL.md).** With live payments and no email settings, checkout refuses to take money.
- **Proof** is on the admin order page: the sentence the customer ticked, when, the version of the terms, when the confirmation was sent and when the Blueprint was delivered.
- **If the email fails**, the trip page asks the customer to correct their address and send it again. The site tries every five minutes for an hour, then every three hours, and the admin overview shows it. Staff can also send the confirmation themselves and open the Blueprint on the order page. Until then the customer can cancel for a full refund.
- **Cancelling**: `/cancel`, linked in the footer, and on the trip page while the customer still has the right. EU rules ask for this since 19 June 2026 ([Directive 2023/2673](https://eur-lex.europa.eu/legal-content/PT/TXT/PDF/?uri=OJ%3AL_202302673), art. 11a). We couldn't confirm the Portuguese law that applies it.
- **Refunds are made by a person.** A cancellation shows on the admin overview with the amount and the last day to refund. Make it on the order page, under Billing.

## Trade-offs
If the closest plan is over the budget, or has a lower cabin or hotel level than asked, the customer chooses on the trip page before any airline, hotel or booking link is shown. Accepting opens the plan and ends the trade-off refund. Declining records a full refund for staff to make. A price rise after delivery doesn't reopen the refund.

## Price recheck
One per Blueprint, within 48 hours of delivery (`src/lib/recheck.ts`). It asks the flight supplier and Nuitée for today's price of the same flights and hotels, and changes neither the plan nor any right. It isn't offered when all prices are our own estimates. Prices from test keys are labelled as test prices.

## Free change
One per Blueprint, within 48 hours of delivery (`src/lib/change.ts`): the level of stay, or the start date by up to 3 days. Approved by Godfrey on 29 December 2026. The new plan replaces the first only if it is within the cap and no further from the request than the current one; otherwise the change isn't used up. The first plan is kept so the customer can go back once. The delivery date, and so the end of the right to cancel, doesn't move.

## Known gaps
- **Bounced emails.** "Sent" means that our mail server accepted the message. A wrong address at a real domain can bounce later, and the site doesn't notice: watch info@travelfolio.agency for bounces.
- **Holidays.** The cancel deadline moves from a weekend to Monday, but public holidays aren't taken into account.
- **Reminders in South Africa.** See question 11.

## Unpaid trips (`src/lib/unpaid.ts`)
- **Deleted after 72 hours**, checked every hour, with any name and email typed in. Daily totals stay for the analytics page. Backups keep a copy for about 7 more days.
- **Never while money can still arrive.** The site first asks Stripe about each checkout. It keeps the trip if one is open, paid or on its way (Pix can be slow), or if Stripe doesn't answer. If Stripe says a checkout was paid and we missed the notice, the site records the payment. A trip kept past five days shows on the admin overview.
- **One reminder after 24 hours**, only for visitors who ask for it, with an unticked box at checkout or the form under it. We treat it as marketing, which needs prior consent in Portugal ([Garrigues on the CNPD's directive](https://www.garrigues.com/pt-PT/news/nova-diretriz-da-cnpd-marketing-direto-o-tem-mudar-na-forma-empresas-fazem-marketing)), and in general in South Africa ([DLA Piper](https://www.dlapiper.com/en/insights/publications/2025/01/data-protection-guidance-note-on-direct-marketing)) and Australia ([ACMA](https://www.acma.gov.au/avoid-sending-spam)). The exception for existing customers needs a sale. The email says who we are and how to stop. We read these pages on 26 December 2026; we didn't check Brazil's rules.
- **Everyone else** sees on the trip page until when it is kept, highlighted after 24 hours.

## Questions for the lawyers
0. Does our checkout consent, confirmed by email before delivery, validly end the 14-day right when the Blueprint is delivered, in every launch country? May we end the trade-off refund once the customer accepts, and leave later price rises out of it? Does the free change after delivery affect either?
1. Is the Blueprint digital content or a service for the right to cancel, and is the checkout wording right?
2. Do links to book flights and stays together make this a "linked travel arrangement", or require registration as a travel agency (Decreto-Lei 17/2018)?
3. **Company details.** [Article 171 of the Código das Sociedades Comerciais](https://informador.pt/legislacao/lexit/codigos/direito-comercial/codigo-das-sociedades-comerciais/titulo-i-parte-geral-2/capitulo-xiv-publicidade-de-actos-sociais/artigo-171-o-mencoes-em-actos-externos/) names websites. It asks for the company's name, type, registered office, registry office, registration number and NIPC, and for a sociedade por quotas also its share capital. [Article 528](https://informador.pt/legislacao/lexit/codigos/direito-comercial/codigo-das-sociedades-comerciais/titulo-vii-disposicoes-penais/artigo-528-o-ilicitos-de-mera-ordenacao-social/) sets a fine of €250 to €1,500 for leaving them out. We read these on an unofficial site (22 December 2026). The terms show all of these; proofs of payment and emails show fewer. Is that enough, and is Vila Nova de Gaia, which registered the company's last change, the right office to name? If any of the capital is unpaid, the paid amount must be shown too.
4. Could the step-free choice and the free-text notes count as health data, and is the notice enough?
5. Does POPIA apply to the Portuguese company, and is the South African section enough? Does the Electronic Communications and Transactions Act need more on the site (section 43)?
6. Xneelo handles our email in South Africa, which has no EU adequacy decision. Its [data processing agreement](https://xneelo.co.za/legal/client-data-processing-agreement/) applies by itself and names the GDPR and the EU's standard contractual clauses, but we couldn't see that the clauses cover data going from us to Xneelo. Are they enough, or is an EU email provider better?
7. The company's registered purpose and main activity code (CAE 70200) are business consulting. Do they cover selling trip planning to consumers online, or must they be changed first?
8. Is the Lisbon arbitration centre the right one to name?
9. **Australia.** Does the Privacy Act 1988 apply to the Portuguese company, given its exemption for small businesses? A bill to change that Act was out for consultation in September 2026. Is the wording on the Australian Consumer Law in the terms enough, and does the refund section fit with it?
10. **Brazil.** Read on 26 December 2026.
    - Article 49 of the Consumer Protection Code lets consumers withdraw within 7 days of an online purchase. We found no exception for digital content that has been delivered. Does losing the right on delivery, agreed at checkout, hold in Brazil? If not, a Brazilian customer could read the Blueprint and still get the fee back within 7 days. The terms promise the rights in the Code without settling this.
    - Does [Decree 7.962/2013](https://planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm) need more on the site? It asks for the company's details in a prominent place, extra costs in the price (we mention the IOF tax beside the pay button), a contract summary, and withdrawal with the same tool as the purchase.
    - Does the LGPD apply to the Portuguese company, and does it then need a named person in charge (encarregado)? Brazil and the EU have recognised each other's data protection since January 2026 ([White & Case](https://www.whitecase.com/insight-alert/mutual-adequacy-between-eu-and-brazil-new-era-transatlantic-data-transfers)).
    - Is the Brazilian Portuguese version (`/br`) right, including "direito de arrependimento" for the 14-day right to cancel?
11. **Reminder emails.** Is an unticked box, or typing an address into the reminder form, enough consent in Portugal, South Africa, Australia and Brazil? In South Africa, does one reminder that the visitor asked for make us a "direct marketer" who must register with the National Consumer Commission and check its opt-out registry under the 2026 regulations ([Fasken](https://www.fasken.com/en/knowledge/2026/09/a-step-in-the-right-direction-or-more-red-tape-for-direct-marketers))? They also ask for a contact number in each message, which our email doesn't have.
