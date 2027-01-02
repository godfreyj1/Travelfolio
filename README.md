# Travelfolio

Budget-first trip planning: the traveller sets destination, cabin class, days and a hard budget; Travelfolio assembles flights, lodging, ground transport and sightseeing under that cap, checks it automatically, and the traveller books each part directly.

Built from the MVP business case (Portugal EUR / South Africa ZAR launch), with Australia (AUD) and Brazil (BRL) added as launch markets.

The public site is in English (UK) and European Portuguese (same addresses under `/pt`). Visitors from Portugal and Brazil start in Portuguese, everyone else in English, and anyone can switch: [docs/LANGUAGES.md](docs/LANGUAGES.md).

## What's in the app

| Page / route | What it does |
| --- | --- |
| `/` | Landing page and the **Free Budget Check**: one place, your own multi-city route (up to 5 cities with nights each) or a whole country (any of about 240; we suggest the cities and nights, listed in `src/lib/country-trips.ts`); return, open-jaw or multi-city flights; dates, cabin, party, hotel level, direct-only or flexible routing (connections of 90+ minutes), holiday type, reason for travel optional car hire (pick-up and drop-off city, airport or city centre, dates and times, car class, manual or automatic, driver age, child seats, extra driver, GPS, zero-excess cover), optional extras counted inside the cap (insurance, meals and spending money, seat selection) and hard budget. The form has two steps: the trip, then comfort and style. Travellers who already have flights can say so (`ownFlights`): the start date is then the day they land and no flight is searched or counted. Instant verdict: feasible / tight / fits at a lower level / unrealistic, plus season and cheaper-date tips |
| `/order/[id]` | **Free masked Blueprint preview** (three options with real totals, approximate flight times, stops, hotel star level and distance to the main sight; airline, hotel names and links hidden), then the paid details form and checkout. After payment the same page shows the **full Blueprint** with booking links and an "Email me a copy" option |
| `/order/[id]/demo-checkout` | Pretend payment page for walking through the journey without a live processor |
| `/order/[id]/return` | Confirms payment server-side, then drafts the Blueprint in the background |
| `/shared/[key]` | Read-only page for travel companions, with its own address (`src/lib/share.ts`): the preview before payment, the full plan after. Never the customer's name, payment or access needs |
| `/blueprint/[id]` | Shareable full Blueprint page (after payment) |
| `/order/[id]/receipt` | Printable proof of payment for the planning fee, including refunds. Not an invoice |
| `/cancel` | Customers cancel within 14 days: [docs/LEGAL.md](docs/LEGAL.md) |
| `/invoice` | Customers ask to be sent their invoice, with their booking reference and email |
| `/api/v1/sales/daily`, `/api/v1/sales/numbers` | Daily sales for the invoicing system, and its invoice numbers back |
| `/admin` | Overview: review queue, late orders, payments that need attention. The full admin area (orders, billing, analytics, customers, staff, settings, activity) is described in [docs/ADMIN.md](docs/ADMIN.md) |
| `/admin/orders/[id]` | Edit every line, entry notes, re-run the engine, mark prices verified, publish, assign, refund |
| `/api/webhooks/stripe` | Signed payment notifications, so a payment counts even if the customer never returns to the site |
| `/sample` | Sample Blueprint (Lisbon to Japan, Tokyo then Kyoto, open-jaw, Premium Economy, €4,200) |
| `/privacy`, `/terms`, `/cookies` | Privacy Policy, Terms of Use and Cookie Policy, in English and Portuguese (need a lawyer before launch). Text and open points: [docs/LEGAL.md](docs/LEGAL.md) |

### How the engine works

- `src/lib/trip.ts` turns the search into stops with check-in dates, the flight slices for the chosen pattern (return: in and out of the first city; open-jaw: into the first, home from the last; multi-city: a flight between every city) and the train/coach/short-flight hops between cities.
- `src/lib/solver.ts` searches flights for the requested cabin and neighbouring cabins, hotels at 2 to 5 stars in every city (the same standard across the trip), hops between cities, transfers and activities spread across the cities, prices every combination including extra bags, tourist tax and a 6% (EUR) / 8% (ZAR) FX and fee buffer, and picks:
  - **Recommended (balanced)**: requested cabin, your hotel floor, weighted by the traveller's "protect" choice.
  - **Option A**: upgrade a flight leg and pay for it with the stay; if no upgrade fits, same cabin with a cheaper stay.
  - **Option B**: a better stay, allowing one cheaper flight leg (split cabin).
- `src/lib/insights.ts` adds traveller value-adds: peak/low season (estimates are adjusted by season), cheaper departure days within the traveller's flexibility, money and plug notes per country, hidden-cost checklist, separate-ticket and EU261 disruption guidance. Season and date tips are free; the rest is in the paid Blueprint.
- `src/lib/ai.ts` asks Claude (`claude-opus-5-5`) for the day-by-day plan and first-draft entry notes (shown as guidance to confirm with official sources).
- `src/lib/verify.ts` checks every Blueprint automatically: totals add up, under the cap, connections of at least 90 minutes, every night covered, direct-only respected, car dates inside the trip. It also records, per part, whether the price came from a live API or is an estimate. Passing Blueprints open straight away, unless the customer must first accept a trade-off or the confirmation email is still unsent (`src/lib/deliver.ts`); a failure shows on the admin overview for a person to change the trip or refund. An estimate is never shown as verified.
- We **never take payment for travel**. Only the planning fee is charged. Booking flights through Duffel is built but off, for testing only: [docs/FLIGHT-BOOKING.md](docs/FLIGHT-BOOKING.md).

## Providers and keys

Every provider has a built-in estimate so the whole flow runs with no keys. A live provider switches on when its key is set, and falls back to the estimate if it fails. The admin page shows which source each line came from.

| Area | Live provider | Status |
| --- | --- | --- |
| Flights | Duffel offer requests | Written, **not yet tested with a real key** |
| Transfers | Google Maps Routes (transit time) | Written, not yet tested; prices still estimated |
| Apartments and houses | Our own rough estimate (`src/lib/stay.ts`) + filled-in Booking.com and Airbnb searches; Nuitée names real ones when it has them | Airbnb has no price API for travel agencies. Duffel Stays can filter by apartment, holiday home and villa, once Duffel gives access |
| Hotels | Estimates + Booking.com search links with affiliate ID | No live price API yet |
| Activities | Estimates + GetYourGuide search links with partner ID | Live API needs partner approval |
| AI itinerary | Anthropic Claude | Written, not yet tested with a real key |
| Payments | Stripe Checkout (EUR, ZAR, AUD and BRL). Paystack code is kept but off unless `PAYSTACK_ENABLED=1` | Written, **not yet tested with real keys** |

Estimates come from `src/lib/places.ts` (20 cities, rough placeholder prices). Replace with a real corridor dataset before marketing.

## Run locally

```bash
npm install
cp .env.example .env.local   # add any keys you have
npm run dev                  # http://localhost:3000
```

In development, if the real payment can't start, the form offers **"Continue with a demo payment"**, which opens a pretend checkout page. On a production build, set `ALLOW_MOCK_PAYMENTS=1` only for a demo site.

## Tests

```bash
npm test        # payments, refunds, invoice requests, staff sign-in, reports
```

## Deploy

On Render, in Frankfurt: see [docs/DEPLOY-RENDER.md](docs/DEPLOY-RENDER.md). For a Linux server you maintain yourself, [docs/DEPLOY-XNEELO.md](docs/DEPLOY-XNEELO.md) still works. To test payments locally: [docs/TEST-STRIPE-LOCALLY.md](docs/TEST-STRIPE-LOCALLY.md).


Orders, settings, staff and visitor counts are stored in JSON files (`DATA_DIR`), for one server process only, so deploy to a host with a persistent disk (a small VPS, Render or Railway with a volume). On serverless hosts such as Vercel the file is not kept: move `src/lib/jsonfile.ts` and `src/lib/audit.ts` to Postgres first.

## Known gaps before launch

- Live API adapters need testing with real keys. Trains between cities are estimates with a comparison link; a rail API (e.g. Trainline or Rail Europe partner APIs) is not connected.
- Car hire is an estimate (`src/lib/providers/cars.ts`) with a search link; connect a car-hire broker partner API and set `CAR_AFFILIATE_URL` before launch.
- Season, weekday and country data in `src/lib/places.ts` are rough placeholders; replace with fare history and a maintained country dataset.
- Emails to customers are off until the mailbox is set up: [docs/EMAIL.md](docs/EMAIL.md).
- Payment webhooks and refunds are tested against simulated processor answers, **not yet with real Stripe test keys**.
- Every sale is invoiced by a separate certified invoicing system, not chosen yet. Daily sales are ready as Excel and over an API ([docs/INVOICING-API.md](docs/INVOICING-API.md)); the connector to the chosen system still has to be written.
- The legal pages need a lawyer's review: [docs/LEGAL.md](docs/LEGAL.md).
