# Test a Paystack payment on your own computer

This runs Travelfolio on your machine with your **Paystack test** secret key and walks through one South African (ZAR) order. No real money moves in test mode.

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

1. If your Paystack key is in a `.env` file elsewhere, copy that file into the `travelfolio` folder and rename it to `.env.local`.
2. Open it in a text editor and make sure it has these lines, with the variable names exactly like this:

```
PAYSTACK_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxx
ADMIN_PASSWORD=pick-any-password
```

- Use the key that starts with **`sk_test_`** (the secret key). The public key (`pk_test_`) is not needed.
- You can also add `STRIPE_SECRET_KEY=sk_test_...` to test euro payments.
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
4. You should land on Paystack's checkout page showing R490 or R850.
5. Pay with one of Paystack's **test cards**. Find the current list in your Paystack dashboard or at https://paystack.com/docs/payments/test-payments. At the time of writing the common success card is `4084 0840 8408 4081`, any future expiry date, CVV `408`. Check it against Paystack's page, because test details can change.
6. After paying, Paystack sends you back to Travelfolio, which checks the payment with Paystack directly. You should see **"Payment received. Your Blueprint is being built."**

## 6. Check the researcher side
1. Open http://localhost:3000/admin, leave the email empty and sign in with your `ADMIN_PASSWORD`.
2. Your order appears in the review queue with status "To review". Open it to see the draft Blueprint.
3. In the Paystack dashboard (test mode) → Transactions, the payment should show as successful.

## 7. Try a refund
1. In the admin area, open the order. Under **Billing**, the payment should be marked **Test**.
2. Click **Refund this payment**, give a reason, tick the box and click **Refund**.
3. The refund shows as pending or refunded. Click **Get latest status** to ask Paystack again, and check it appears in the Paystack dashboard (test mode).

Paystack can't send notifications to your own computer. If you close the page before returning to the site, open the order and click **Check payments with the payment company** instead.

## If something goes wrong

| What you see | Likely cause |
| --- | --- |
| Checkout goes straight back to the site with no Paystack page | The key isn't being read. Check the file is named `.env.local`, sits next to `package.json`, uses `PAYSTACK_SECRET_KEY=`, then stop (`Ctrl+C`) and restart `npm run dev`. |
| "Payment could not be started" | Paystack rejected the request. Check the terminal for the message from Paystack, often a wrong or live key, or ZAR not enabled on the account. |
| "We couldn't confirm your payment" | The payment didn't succeed or was cancelled. Try again with the success test card. |
| Order stuck at "being built" | Refresh `/admin` after a minute; check the terminal for errors. |
