# Live flight prices

One supplier at a time gives prices, airlines and flight numbers. The customer always books and pays on another site.

| | Duffel (used now) | Ignav |
| --- | --- | --- |
| Key | `DUFFEL_ACCESS_TOKEN`, a test key with test flights | `IGNAV_API_KEY` |
| Switched on by | Default | `FLIGHT_SUPPLIER=ignav` and the key. The key alone does nothing |
| Booking links | Google Flights search | The airline's own site, or Google Flights if Ignav has no link |
| Cost | Live prices without bookings aren't allowed ([clause 2.5(d)](https://duffel.com/services-agreement)) | $2 per 1,000 requests after the first 1,000 ([prices](https://ignav.com/pricing), read 2 January 2027) |

## Before switching Ignav on
1. Ignav has answered where its fares come from and that it may supply them for commercial use. Its site doesn't say. Some of the links it returned carry campaign codes that don't belong to us (for example `metasearch` and `mp=KYBR` in an Air France link), so ask whether we may publish them.
2. We know which company it is and in which country, and have its data processing terms. Its privacy page names neither.
3. The privacy page is changed in all three files in `src/content/legal`: replace Duffel with Ignav under "Who receives your data" and "Data outside the EU". Ignav gets the route, dates, cabin and the number of adults, children and infants. It doesn't get ages, names or contact details. Change `LEGAL_VERSION` too.
4. A spending limit is set in the [Ignav dashboard](https://ignav.com/dashboard).

## Switch on
On Render, open the service's **Environment** page, add `IGNAV_API_KEY` and `FLIGHT_SUPPLIER` = `ignav`, and save. **Admin > Settings > Connections** then shows Ignav and this month's requests. To go back, delete `FLIGHT_SUPPLIER`.

## How it works
- **Requests.** Each search and each booking-link lookup is one request. Links are only looked up for paid Blueprints.
- **Limit.** After `IGNAV_FREE_LIMIT` requests in a calendar month (5,000 if not set, about $10), free checks and previews use our own estimates. Paid Blueprints always get live prices, up to the limit in the Ignav dashboard.
- **If Ignav fails**, the plan uses our estimate and says so, as with every supplier.
- **Connections** stay within one airline's flight numbers, because Ignav can't say whether a mix of airlines is one protected ticket. This can hide some cheaper fares.
- **Separate tickets.** Different cabins, or more than four flights, are priced one by one and marked as separate tickets. Ignav can also sell one trip as several tickets; each then has its own link.
- **Bags.** When Ignav doesn't say that a checked bag is included, we add our own estimated fee.
- **Links** differ by airline. Vueling and Air France links carried the exact flights; Jetstar and Kenya Airways links only the route and date, so the customer picks the flight number.
