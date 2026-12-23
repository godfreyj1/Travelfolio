# Legal pages

`/privacy`, `/terms` and `/cookies`, and the same under `/pt`. This isn't legal advice: lawyers for Portugal, South Africa and Australia have to approve the text before launch.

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
- **It ends early only if** the customer ticked the box at checkout, our confirmation email was sent, and the Blueprint was delivered after that ([Decreto-Lei 24/2014](https://www.fd.ulisboa.pt/wp-content/uploads/2023/03/Decreto-Lei-24-2014-contratos-celebrados-a-distancia-e-fora-do-estabelecimento-comercial.pdf), arts. 6, 15 and 17). If the email couldn't be sent in time, they keep the 14 days, and the site knows that. **So set up email first: [EMAIL.md](EMAIL.md).**
- **Cancelling**: `/cancel`, linked in the footer, and on the trip page while the customer still has the right. EU rules ask for this since 19 June 2026 ([Directive 2023/2673](https://eur-lex.europa.eu/legal-content/PT/TXT/PDF/?uri=OJ%3AL_202302673), art. 11a). We couldn't confirm the Portuguese law that applies it.
- **Refunds are made by a person.** A cancellation shows on the admin overview with the amount and the last day to refund. Make it on the order page, under Billing.

## Known gaps
- **Holidays.** The cancel deadline moves from a weekend to Monday, but public holidays aren't taken into account.
- **Unpaid trips** are kept, with any name and email typed in, until someone asks for deletion. The privacy policy says so, but the GDPR expects a time limit.

## Questions for the lawyers
1. Is the Blueprint digital content or a service for the right to cancel, and is the checkout wording right?
2. Do links to book flights and stays together make this a "linked travel arrangement", or require registration as a travel agency (Decreto-Lei 17/2018)?
3. **Company details.** [Article 171 of the Código das Sociedades Comerciais](https://informador.pt/legislacao/lexit/codigos/direito-comercial/codigo-das-sociedades-comerciais/titulo-i-parte-geral-2/capitulo-xiv-publicidade-de-actos-sociais/artigo-171-o-mencoes-em-actos-externos/) names websites. It asks for the company's name, type, registered office, registry office, registration number and NIPC, and for a sociedade por quotas also its share capital. [Article 528](https://informador.pt/legislacao/lexit/codigos/direito-comercial/codigo-das-sociedades-comerciais/titulo-vii-disposicoes-penais/artigo-528-o-ilicitos-de-mera-ordenacao-social/) sets a fine of €250 to €1,500 for leaving them out. We read these on an unofficial site (22 December 2026). The terms show all of these; proofs of payment and emails show fewer. Is that enough, and is Vila Nova de Gaia, which registered the company's last change, the right office to name? If any of the capital is unpaid, the paid amount must be shown too.
4. Could the step-free choice and the free-text notes count as health data, and is the notice enough?
5. Does POPIA apply to the Portuguese company, and is the South African section enough? Does the Electronic Communications and Transactions Act need more on the site (section 43)?
6. Xneelo handles our email in South Africa, which has no EU adequacy decision. Its [data processing agreement](https://xneelo.co.za/legal/client-data-processing-agreement/) applies by itself and names the GDPR and the EU's standard contractual clauses, but we couldn't see that the clauses cover data going from us to Xneelo. Are they enough, or is an EU email provider better?
7. The company's registered purpose and main activity code (CAE 70200) are business consulting. Do they cover selling trip planning to consumers online, or must they be changed first?
8. Is the Lisbon arbitration centre the right one to name?
9. **Australia.** Does the Privacy Act 1988 apply to the Portuguese company, given its exemption for small businesses? A bill to change that Act was out for consultation in September 2026. Is the wording on the Australian Consumer Law in the terms enough, and does the refund section fit with it?
