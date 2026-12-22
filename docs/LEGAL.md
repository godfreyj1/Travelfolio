# Legal pages

`/privacy`, `/terms` and `/cookies`, and the same under `/pt`. This isn't legal advice: a lawyer in Portugal and one in South Africa have to approve the text before launch.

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

## Known gaps
- **Confirmation by email.** The customer loses the 14-day right to cancel only if we confirm their agreement on a "durable medium", such as an email ([Decreto-Lei 24/2014](https://www.fd.ulisboa.pt/wp-content/uploads/2023/03/Decreto-Lei-24-2014-contratos-celebrados-a-distancia-e-fora-do-estabelecimento-comercial.pdf), arts. 6, 15 and 17). The site can't send email yet. Until it can, assume customers may cancel within 14 days. The proof of payment page shows the agreement, but a page alone may not count.
- **Cancel button.** Since 19 June 2026, EU rules ([Directive 2023/2673](https://eur-lex.europa.eu/legal-content/PT/TXT/PDF/?uri=OJ%3AL_202302673), art. 11a) ask for a cancel function on the site wherever customers can still cancel. We couldn't confirm the Portuguese law that applies it. The site only offers cancelling by email.
- **Unpaid trips** are kept, with any name and email typed in, until someone asks for deletion. The privacy policy says so, but the GDPR expects a time limit.

## Questions for the lawyers
1. Is the Blueprint digital content or a service for the right to cancel, and is the checkout wording right?
2. Do links to book flights and stays together make this a "linked travel arrangement", or require registration as a travel agency (Decreto-Lei 17/2018)?
3. Which company details must the site show, such as the registry office and share capital?
4. Could the step-free choice and the free-text notes count as health data, and is the notice enough?
5. Does POPIA apply to the Portuguese company, and is the South African section enough? Does the Electronic Communications and Transactions Act need more on the site (section 43)?
6. Xneelo handles our email in South Africa, which has no EU adequacy decision. Its [data processing agreement](https://xneelo.co.za/legal/client-data-processing-agreement/) applies by itself and names the GDPR and the EU's standard contractual clauses, but we couldn't see that the clauses cover data going from us to Xneelo. Are they enough, or is an EU email provider better?
7. Is the Lisbon arbitration centre the right one to name?
