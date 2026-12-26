# Languages

The public site is in English (UK), European Portuguese and Brazilian Portuguese. The admin area is in English only.

## Which language a visitor gets

1. **Their own choice.** Clicking EN, PT or BR in the header is remembered for a year in a first-party cookie called `lang`. The cookie is only set by that click.
2. **Their location.** On a first visit from an internet address in Portugal, English pages forward to European Portuguese, and in Brazil to Brazilian Portuguese.
3. **English (UK)** for everyone else, including South Africa and addresses we can't place.

The country comes from the same lookup as VAT (`src/lib/geo.ts`). It is not always right, for example with a VPN, which is why the switch is on every page.

We never forward search engines, links between our own pages, order pages, or anyone who opens a `/pt` or `/br` address. That keeps every version reachable from every country.

## Addresses

| English | Portugal | Brazil |
| --- | --- | --- |
| `/` | `/pt` | `/br` |
| `/sample` | `/pt/sample` | `/br/sample` |
| `/order/[id]` | `/pt/order/[id]` | `/br/order/[id]` |

Every public page works the same way. Pages live in `src/app/[lang]/`, and `src/proxy.ts` maps `/sample` to the English one. Always build links with `href(lang, "/sample")`. List each new page in `PUBLIC_PAGES` (`src/lib/seo.ts`) with the languages it exists in, so search engines are told about them.

## Adding or changing a text

The English text is the key. If you change it, change the key too, or the page falls back to English.

| Text | How to show it | Where the European Portuguese goes |
| --- | --- | --- |
| Forms and other browser parts | `const { t } = useLang()`, then `t("...")` | `src/i18n/pt-forms.ts` |
| Server pages | `t = translator(lang)`, then `t("...")` | `src/i18n/pt-pages.ts` |
| Texts kept on an order (options, tips, checks, errors) | `say = sayer(lang)`, then `say(text)` | `src/i18n/pt-stored.ts` |
| Sights | `say(title)` | `src/i18n/pt-sights.ts` |

The Brazilian text goes in the file of the same name starting with `br-` (`br-forms.ts` and so on). Those files hold only what differs: a text missing there shows in European Portuguese. City names Brazilians write differently are in `br-cities.ts`. Policies are in `src/content/legal/br.ts` and emails in `src/content/emails.ts`.

Orders are stored in English and translated when shown, so staff read English and the customer can switch at any time. The exception is the day plan written by Claude: it is written in the language the customer ordered in and stays in it. Notes typed by staff are shown as typed.

`src/lib/language.test.ts` fails if a `t("...")` text has no Portuguese, if English is left in a planned trip, or if a Brazilian text uses common European words such as "comboio" or "telemóvel".

## House words

| English | Portugal | Brazil |
| --- | --- | --- |
| Trip Blueprint, Blueprint | Plano de viagem | Plano de viagem |
| Assisted Booking | Reserva Assistida | Reserva Assistida |
| planning fee | taxa de planeamento | taxa de planejamento |
| proof of payment | comprovativo de pagamento | comprovante de pagamento |
| right to cancel | direito de livre resolução | direito de arrependimento |
| Terms of Use | Termos de Utilização | Termos de Uso |
| free budget check | verificação gratuita do orçamento | consulta gratuita de orçamento |
| transfer | transfer | traslado |
| travel insurance | seguro de viagem | seguro-viagem |
| tax number | NIF | CPF, CNPJ ou outro número fiscal |

A Brazilian reader did not know the word "Blueprint", so neither Portuguese version uses it. "Plano de viagem" is a product name, with a capital like "Reserva Assistida". Always write the whole phrase, so it is easy to replace if the name changes. The options inside it are "opção", not "plano", wherever both appear together.

Customers see dates as day/month/year in every language (13/04/2027), through `dayMonthYear` in `src/lib/dates.ts` or `say(text)`. Orders and links keep 2027-04-13.

In Portugal, address the reader formally ("o seu", "pode"). In Brazil, use "você". The invoice stays "fatura" in Brazil, because it is a Portuguese invoice and not a Brazilian "nota fiscal".

Both Portuguese versions were written by Claude. A Brazilian reviewed the home page, the prices, the introduction to the sample and its tips (26 December 2026). The other forms, order pages, emails and policies have not been read by a Brazilian yet.
