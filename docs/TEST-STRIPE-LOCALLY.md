# Test a Stripe payment on your own computer

This runs Travelfolio on your machine with your **Stripe test** secret key and walks through one South African (ZAR) order. Orders in other currencies work the same way. No real money moves in test mode.

## 1. Install the tools (once)
- **Node.js 22 LTS**: https://nodejs.org (choose the LTS installer).
- **Git**: https://git-scm.com/downloads

## 2. Get the code (once)
In a terminal:

```bash
git clone https://github.com/godfreyj1/Travelfolio.git
cd travelfolio
npm install
```

## 3. Put your keys in the right file
Next.js reads keys from a file called **`.env.local`** in the **`travelfolio` folder itself** (the same folder as `package.json`). It must be a file, not a folder.

1. In the Stripe dashboard, switch to test mode or a sandbox and copy the **secret key** from the API keys page.
2. Create or open `.env.local` in a text editor and make sure it has these lines, with the variable names exactly like this:

```
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxx
ADMIN_PASSWORD=pick-any-password
```

- Use the key that starts with **`sk_test_`** (the secret key). The public key (`pk_test_`) is not needed.
- An old `PAYSTACK_SECRET_KEY` line is ignored. You can delete it.
- Don't upload this file to GitHub. The project already ignores it.

## 4. Start the app

```bash
npm run dev
```

Open http://localhost:3000

## 5. Place a test order
1. In the **Free budget check**, choose **From: Johannesburg (JNB)**. The currency switches to **ZAR**.
2. Choose a destination (for example Mauritius), set a budget such as **R60,000**, and click **Check if my budget works**.
3. Click **Get my verified Blueprint**, fill in the details form, tick the terms box and click **Pay**.
4. You should land on Stripe's checkout page showing R490 or R850.
5. Pay with Stripe's test card `4242 4242 4242 4242`, any future expiry date, any three-digit CVC and a billing address in the country you ordered from. To see a declined payment, use `4000 0000 0000 0002`. More cards are at https://docs.stripe.com/testing.
6. After paying, Stripe sends you back to Travelfolio, which checks the payment with Stripe directly. You should see **"Payment received. Your Blueprint is being built."**

## 6. Check the admin side
1. Open http://localhost:3000/admin, leave the email empty and sign in with your `ADMIN_PASSWORD`.
2. Your order should already be **Published**: the platform checks Blueprints automatically. Open it from Orders to see "How we checked this Blueprint", including which parts are live prices and which API each estimate still needs.
3. In the Stripe dashboard (test mode) → Payments, the payment should show as successful. Check that it was charged in ZAR, and which currency it was converted to.
4. Back on the order page, **Billing** should show the billing address you typed and a card country. Test cards belong to fixed countries (`4242...` counts as a US card), and an order on your own computer has no real internet address, so a South African test order will normally say its VAT **needs checking**. That's expected here. For a Portuguese card, use `4000 0062 0000 0007`.

## 7. Try a refund
1. In the admin area, open the order. Under **Billing**, the payment should be marked **Test**.
2. Click **Refund this payment**, give a reason, tick the box and click **Refund**.
3. The refund shows as pending or refunded. Click **Get latest status** to ask Stripe again, and check it appears in the Stripe dashboard (test mode).

Stripe can't send notifications to your own computer. If you close the page before returning to the site, open the order and click **Check payments with the payment company** instead.

## If something goes wrong

| What you see | Likely cause |
| --- | --- |
| Checkout goes straight back to the site with no Stripe page, or shows the demo checkout | The key isn't being read. Check the file is named `.env.local`, sits next to `package.json`, uses `STRIPE_SECRET_KEY=`, then stop (`Ctrl+C`) and restart `npm run dev`. |
| "Payment could not be started" | Stripe rejected the request. Check the terminal for the message from Stripe, often a wrong key. |
| "We couldn't confirm your payment" | The payment didn't succeed or was cancelled. Try again with the success test card. |
| Order stuck at "being built" | Refresh `/admin` after a minute; check the terminal for errors. |

## Payments in reais, with Pix
Pix is the instant bank payment most Brazilians use. [Stripe offers it to businesses in Portugal](https://docs.stripe.com/payments/pix), for payments in reais only. The code needs nothing extra.

1. In the Stripe dashboard, open **Settings → Payment methods** and switch on **Pix**, in test mode and later in live mode. Stripe may review the request.
2. Choose **From: São Paulo**, go to checkout and select Pix. Use `000.000.000-00` as the test CPF, then **Simulate scan**.
3. Pix can confirm after the customer has left the page, so the notification `checkout.session.async_payment_succeeded` must be on ([ADMIN.md](ADMIN.md)).

Pix refunds must be made within 90 days of the payment. Stripe adds the 3.5% IOF tax on top of our price in the customer's banking app. Cards from Brazil also work when no Pix is offered. We don't offer payment in instalments.
