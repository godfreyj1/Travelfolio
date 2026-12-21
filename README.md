# Travelfolio

Budget-first trip planning: the traveller sets destination, cabin class, days and a hard budget; Travelfolio assembles flights, lodging, ground transport and sightseeing under that cap, a researcher verifies it, and the traveller books each part directly.

Built from the MVP business case (Portugal EUR / South Africa ZAR launch).

## What's in the app

| Page / route | What it does |
| --- | --- |
| `/` | Landing page and the **Free Budget Check** (six-field form, instant verdict: feasible / tight / unrealistic, category split) |
| `/order/[id]` | Paid intake (passport, bags, stops, hotel floor, mobility, trade-off priority) and tier choice, then checkout |
| `/order/[id]/return` | Confirms payment server-side, then drafts the Blueprint in the background |
| `/blueprint/[id]` | The customer's Trip Blueprint: trade-off sheet (Balanced / Option A / Option B), flight and transfer cards, day-by-day plan, lead-time warnings, entry notes. Visible only once published |
| `/admin` | Researcher QA queue (password: `ADMIN_PASSWORD`), flags orders older than 20 h |
| `/admin/orders/[id]` | Edit every line, entry notes, re-run the engine, mark prices verified, publish |
| `/sample` | Sample Blueprint (Lisbon to Tokyo, Premium Economy, €3,200) |
| `/terms` | Draft terms and privacy notice (needs a lawyer before launch) |

### How the engine works

- `src/lib/solver.ts` searches flights for the requested cabin and neighbouring cabins, hotels at 2 to 5 stars, transfers and activities, prices every combination including extra bags, tourist tax and a 6% (EUR) / 8% (ZAR) FX and fee buffer, and picks:
  - **Recommended (balanced)**: requested cabin, your hotel floor, weighted by the traveller's "protect" choice.
  - **Option A**: upgrade a flight leg and pay for it with the stay; if no upgrade fits, same cabin with a cheaper stay.
  - **Option B**: a better stay, allowing one cheaper flight leg (split cabin).
- `src/lib/ai.ts` asks Claude (`claude-opus-5-5`) for the day-by-day plan and first-draft entry notes, which the researcher checks.
- We **never take payment for travel**. Only the planning fee is charged. Duffel is used for prices, not for booking.

## Providers and keys

Every provider has a built-in estimate so the whole flow runs with no keys. A live provider switches on when its key is set, and falls back to the estimate if it fails. The admin page shows which source each line came from.

| Area | Live provider | Status |
| --- | --- | --- |
| Flights | Duffel offer requests | Written, **not yet tested with a real key** |
| Transfers | Google Maps Routes (transit time) | Written, not yet tested; prices still estimated |
| Hotels | Estimates + Booking.com search links with affiliate ID | No live price API yet |
| Activities | Estimates + GetYourGuide search links with partner ID | Live API needs partner approval |
| AI itinerary | Anthropic Claude | Written, not yet tested with a real key |
| Payments | Stripe Checkout (EUR), Paystack (ZAR) | Written, **not yet tested with real keys** |

Estimates come from `src/lib/places.ts` (20 cities, rough placeholder prices). Replace with a real corridor dataset before marketing.

## Run locally

```bash
npm install
cp .env.example .env.local   # add any keys you have
npm run dev                  # http://localhost:3000
```

Without payment keys, checkout uses a fake payment in development. On a production build, set `ALLOW_MOCK_PAYMENTS=1` only for a demo site.

## Deploy

On Xneelo: see [docs/DEPLOY-XNEELO.md](docs/DEPLOY-XNEELO.md). To test Paystack locally: [docs/TEST-PAYSTACK-LOCALLY.md](docs/TEST-PAYSTACK-LOCALLY.md).


Orders are stored in a JSON file (`DATA_DIR`), so deploy to a host with a persistent disk (a small VPS, Render or Railway with a volume). On serverless hosts such as Vercel the file is not kept: move `src/lib/store.ts` to Postgres first.

## Known gaps before launch

- Live API adapters need testing with real keys.
- No emails yet: the researcher sends the Blueprint link manually after publishing.
- Payment webhooks not added (payment is confirmed on the return page only).
- Terms and privacy text is a placeholder for legal review.
