# Languages

The public site is in English (UK) and European Portuguese. The admin area is in English only.

## Which language a visitor gets

1. **Their own choice.** Clicking EN or PT in the header is remembered for a year in a first-party cookie called `lang`. The cookie is only set by that click.
2. **Their location.** On a first visit from an internet address in Portugal or Brazil, English pages forward to Portuguese.
3. **English (UK)** for everyone else, including South Africa and addresses we can't place.

The country comes from the same lookup as VAT (`src/lib/geo.ts`). It is not always right, for example with a VPN, which is why the switch is on every page.

We never forward search engines, links between our own pages, order pages, or anyone who opens a `/pt` address. That keeps both versions reachable from every country.

## Addresses

| English | Portuguese |
| --- | --- |
| `/` | `/pt` |
| `/sample` | `/pt/sample` |
| `/order/[id]` | `/pt/order/[id]` |

Every public page works the same way. Pages live in `src/app/[lang]/`, and `src/proxy.ts` maps `/sample` to the English one. Always build links with `href(lang, "/sample")`. When a page exists in Portuguese, list it as `["en", "pt"]` in `PUBLIC_PAGES` (`src/lib/seo.ts`), so search engines are told about both.

## Adding or changing a text

The English text is the key. If you change it, change the key too, or the page falls back to English.

| Text | How to show it | Where the Portuguese goes |
| --- | --- | --- |
| Forms and other browser parts | `const { t } = useLang()`, then `t("...")` | `src/i18n/pt-forms.ts` |
| Server pages | `t = translator(lang)`, then `t("...")` | `src/i18n/pt-pages.ts` |
| Texts kept on an order (options, tips, checks, errors) | `say = sayer(lang)`, then `say(text)` | `src/i18n/stored.ts` |
| Sights | `say(title)` | `src/i18n/pt-sights.ts` |

Orders are stored in English and translated when shown, so staff read English and the customer can switch at any time. The exception is the day plan written by Claude: it is written in the language the customer ordered in and stays in it. Notes typed by staff are shown as typed.

`src/lib/language.test.ts` fails if a `t("...")` text has no Portuguese, or if English is left in a planned trip.

## House words

| English | Portuguese |
| --- | --- |
| Blueprint | Blueprint |
| Assisted Booking | Reserva Assistida |
| planning fee | taxa de planeamento |
| proof of payment | comprovativo de pagamento |

Address the reader formally ("o seu", "pode") and use European spelling. Brazilians read the same European text for now: there is no Brazilian version. Only Stripe's page is in Brazilian Portuguese, for payments in reais.
