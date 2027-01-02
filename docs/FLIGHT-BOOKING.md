# Booking flights through Duffel (test mode only)

Customers can book the flights of a delivered Blueprint on our site. They pay us through Stripe, and we pay Duffel from our Duffel Balance. Duffel confirmed by email on 2 January 2027 that it supports this.

**It is off, and there is no setting for real bookings.** It stays off the live site until the lawyer answers whether we need a travel agency licence. `src/lib/flight-gate.ts` refuses it on Render, with a live Duffel key, and with a live Stripe key.

## Try it on your own computer
1. Set up the site as in [TEST-STRIPE-LOCALLY.md](TEST-STRIPE-LOCALLY.md).
2. In `.env.local`, have your two **test** keys and the switch:
   ```
   DUFFEL_ACCESS_TOKEN=duffel_test_...
   STRIPE_SECRET_KEY=sk_test_...
   FLIGHT_BOOKING=test
   ```
3. Run `npm run dev`, make a trip with the same cabin both ways, and pay the planning fee with a test card.
4. In the Blueprint, click **Book these flights with us**. Flights of "Duffel Airways" are Duffel's own test airline, and the most reliable to try.
5. Type in the passengers and pay with `4242 4242 4242 4242`.
6. Check three places: the order in the Duffel dashboard (test mode), the charge in Stripe (test mode), and **Admin → Flights**.

Without email settings the plan is held: open the order in the admin area and mark the confirmation as sent. `npm run dev` doesn't run the background jobs, so use **Check again** under Admin → Flights.

## What happens
1. We ask Duffel for today's price of exactly the same flights. This counts as one search.
2. The customer sees the price, the change and refund rules and the airline's conditions, and types in the passengers.
3. We check the price again. If anything changed, the customer sees it first.
4. Stripe **holds** the amount on the card. Nothing is charged yet. Cards only: Pix can't be held.
5. We order from Duffel, once.
   - **Booked**: the card is charged, and the customer gets an email.
   - **Refused**: the hold is released.
   - **No clear answer**: nothing is retried or released. Admin → Flights asks a person to look in the Duffel dashboard. A card hold lasts about 7 days ([Stripe](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)).

The booking page has its own secret address, because it shows names and the airline's reference. Birth dates and passport numbers are deleted as soon as there is an outcome, and a day after the price was shown if nobody booked. Bookings are in `flight-bookings.json`, apart from orders, so this money never reaches our proofs of payment, VAT or daily sales.

## The limit on searches
Duffel doesn't limit us. Above 1,500 searches per booking it charges $0.005 each ([pricing](https://duffel.com/pricing)) and can suspend the account ([services agreement](https://duffel.com/services-agreement), 2.3 and 9.2(b)).

- The site counts every search by month. Admin → Flights shows it, and the overview warns.
- With a live key the limit is 1,500 a month. `DUFFEL_SEARCH_LIMIT` sets another one. With a test key there is none unless you set it.
- Free budget checks stop at 80% and then show our own estimates. The rest is kept for customers who paid.
- One visitor who checks a budget and opens the preview uses 4 searches in Economy and about 9 in Business (measured on 2 January 2027). So 1,500 searches is roughly 170 to 375 visitors.

**A live Duffel key is ignored for now**, for searches too. Clause 2.5(d) bars using Duffel to send people to other sites to book, and today's Blueprint links to Google Flights.

## Not built yet
- Cancelling, changing or refunding a booking on our site. Use the Duffel and Stripe dashboards.
- Extra bags and seats, and mixed cabins (they are separate tickets).
- Airline schedule changes: Duffel can notify us, but we don't listen yet.
- Privacy requests: the customer export and erase under Admin → Customers don't cover flight bookings.

## Must change before real bookings
1. **Lawyer**: whether we need registration as a travel agency (RNAVT), and whether flights sold with a trip plan make us a package organiser, in each country we sell in.
2. **Terms** (`src/content/legal/*`): they say that we don't sell travel and never take payment for flights. They need our role, refunds, airline cancellations and card disputes.
3. **Home page, footer, search texts and proof of payment**: "You book and pay suppliers directly", "No markup added by us", "in your own name".
4. **Call centre page** (`/admin/calls`): "never take money for travel".
5. **Privacy policy**: passengers' names, birth dates, contact details and passports, passed to Duffel and airlines, and how long we keep them.
6. **Price**: customers now pay the exact fare. Duffel charges us $3 per order plus 1%, and 2% when it converts currency, and Stripe charges its card fee. Without a booking fee, every booking loses money.
7. **Exchange rate**: the European Central Bank's, with a rough fallback. Don't sell on the fallback.
8. **Accountant**: VAT on flights we resell (possibly the margin scheme), and how they are invoiced.
9. **Google Flights links**: still on `/blueprint`, `/shared` and for flights we can't book. They must go wherever live Duffel flights are shown.
10. **Duffel Balance**: enough money, and a warning when it runs low. A booking is refused when it is empty.
11. Duffel activates the account, and the code gets a real "on" setting with its own review.
