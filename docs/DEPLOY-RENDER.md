# Putting Travelfolio on Render

Render runs the server for you, including system updates and the HTTPS certificate. [render.yaml](../render.yaml) holds the settings: Frankfurt, one always-on service, and a 5 GB disk for orders, payments, staff and settings.

Cost on 22 December 2026, before VAT: $7 a month for the 512 MB service and $1.25 for the disk ([prices](https://render.com/pricing)). Traffic above 5 GB a month is $0.15 per GB. Check the prices when you sign up.

## Set up
1. Create an account at [render.com](https://render.com) on the free Hobby plan and connect GitHub, giving access to the `travelfolio` repository only.
2. Click **New > Blueprint** and connect `travelfolio`. The branch is `main`. ("Blueprint" is also Render's name for a settings file. It isn't a Travelfolio Blueprint.)
3. If Render asks for these values, fill in what you have. You can add or change them later under the service's **Environment** page. Never send them in chat.

   | Name | Value |
   | --- | --- |
   | `ADMIN_PASSWORD` | A long password for `/admin` |
   | `PUBLIC_BASE_URL` | Your domain, such as `https://your-domain`. Leave it out until the domain works: the site then uses its Render address |
   | `STRIPE_SECRET_KEY` | Start with the test key (`sk_test_...`) |
   | `STRIPE_WEBHOOK_SECRET` | Comes from step 6 |
   | `DUFFEL_ACCESS_TOKEN`, `IGNAV_API_KEY` (read [FLIGHT-DATA.md](FLIGHT-DATA.md) before switching it on), `GOOGLE_MAPS_API_KEY`, `ANTHROPIC_API_KEY` | When you have them |

4. Check that the region says **Frankfurt**. It can't be changed later. Then click **Deploy Blueprint**.
5. When it's live, open the `onrender.com` address and sign in at `/admin`.
6. In Stripe, add the payment notification address as described in [ADMIN.md](ADMIN.md), and put its secret in `STRIPE_WEBHOOK_SECRET`.
7. Domain: service → **Settings → Custom Domains → Add**, then add the DNS records Render shows and click **Verify** ([Render's guide](https://render.com/docs/custom-domains)). Then set `PUBLIC_BASE_URL`, choose **Save, rebuild, and deploy** (the addresses Google reads are fixed when the site is built, so **Save and deploy** isn't enough), and update the address in Stripe.

Where other guides say `.env.local`, use the **Environment** page.

## Check before launch
- **Customer location.** VAT proof, the call centre address limit and sign-in limits need the visitor's real internet address. On Render the site reads it from `cf-connecting-ip`, as [Render describes](https://render.com/articles/host-pocketbase-on-render). Make a test payment, open the order in `/admin`, and check that the internet address country is the country you're in.
- **Memory.** 512 MB should do for the start: we measured up to 266 MB on the public pages, without making a Blueprint. If the service restarts for lack of memory, change `plan` in `render.yaml` to `1c-2g` ($25 instead of $7).

## If the owner password doesn't work
Leave the email empty. The message on the sign-in page says whether the site has no owner password or a different one. Compare what you type with `ADMIN_PASSWORD` under the service's **Environment**. A value on the service itself wins over the same name in a linked environment group, so keep it in one place only. Then choose **Save and deploy**. After 10 attempts, wait 15 minutes.

## If a payment can't start
Admin → **Activity** shows the reason, such as a missing or wrong Stripe key. **Settings → Connections** shows whether a Stripe key is set. Fix the value under **Environment**, then choose **Save and deploy**.

## Check that orders are kept
The disk only helps if the site writes to it. **Settings → Connections → Order storage** must say **OK**. If it doesn't, set `DATA_DIR` under **Environment** to exactly the disk's mount path, `/var/lib/travelfolio`. Until then the site refuses real payments, because the next update would erase the orders. Test payments still work.

## Being found on Google
The site stays out of search results while it's on its `onrender.com` address, so Google doesn't learn a temporary address first. Once step 7 is done:

1. Open `https://your-domain/sitemap.xml`. Every address in it must start with your domain. If not, check `PUBLIC_BASE_URL` and rebuild.
2. Open [Google Search Console](https://search.google.com/search-console), add your domain, and add the DNS record it shows at your domain provider.
3. Under **Sitemaps**, submit `https://your-domain/sitemap.xml`.
4. Paste your home page's address in Google's [Rich Results Test](https://search.google.com/test/rich-results) to check that Google can read it.

Orders, paid Blueprints and `/admin` are always kept out of search. New public pages go in `PUBLIC_PAGES` in `src/lib/seo.ts`.

## Daily running
- **Updates**: a change merged into `main` goes live by itself. The site is away for a few seconds each time, because it has a disk.
- **Backups**: Render copies the disk once a day and keeps each copy for 7 days ([disks](https://render.com/docs/disks)). Restoring one loses everything after it. For longer, download the spreadsheets from `/admin` regularly.
- **Daily sales**: once connected, the site sends them to Cegid Primavera itself ([PRIMAVERA.md](PRIMAVERA.md) lists the values to add under Environment). Until then, download them under Admin → Invoices, or let the invoicing system fetch them over the API ([INVOICING-API.md](INVOICING-API.md)). The key is `INVOICING_API_KEY` on the Environment page, made by Render. `scripts/daily-export.sh` isn't used here, because Render's scheduled jobs can't reach the disk.
- **Old personal data**: the site deletes it itself, shortly after each start and then every three hours.
- **One copy only**: don't add instances. The files work for one running copy.
