# Email

The site emails customers from info@travelfolio.agency through Xneelo:
- **Purchase confirmation**, right after payment, with the terms and what the customer agreed to.
- **Cancellation received**, when they cancel on `/cancel`.
- **Link to the Blueprint**, when they ask for a copy.

An email that fails is tried again every three hours. Purchase confirmations and Blueprint links are tried for 5 days. The admin overview shows problems.

## Set up
1. Wait until travelfolio.agency works at Xneelo, then create the mailbox info@travelfolio.agency in Xneelo's control panel, with a long password used nowhere else.
2. In Render, open the service's **Environment** page and add:

| Name | Value |
| --- | --- |
| `MAIL_HOST` | `smtp.travelfolio.agency`, or the server name Xneelo shows for the domain |
| `MAIL_PORT` | `465` |
| `MAIL_USER` | `info@travelfolio.agency` |
| `MAIL_PASSWORD` | The mailbox password. Only type it in Render, never in chat |
| `PUBLIC_BASE_URL` | `https://travelfolio.agency` once the domain works, so links in emails are right |

3. Choose **Save, rebuild, and deploy** (a new `PUBLIC_BASE_URL` needs the rebuild).
4. **Admin → Settings → Connections**: send a test email to an address outside Xneelo, such as Gmail, and check that it isn't in spam.
5. Check that the domain has SPF and DKIM records, so that mail isn't treated as spam. Xneelo says [DKIM is on by default for new packages](https://xneelo.co.za/help-centre/control-panel/dkim-records-for-mail/). If the domain's DNS is managed elsewhere, add the records there.

If the test says the certificate doesn't match, use the server name for `MAIL_HOST` instead of `smtp.travelfolio.agency`.

## Limits (read on 22 December 2026)
- Xneelo's shared servers allow [500 recipients an hour](https://xneelo.co.za/help-centre/email/i-have-a-mailing-list-how-many-emails-can-i-send-out-on-my-web-hosting-account/), and can suspend an account that sends more. The site sends one to three emails per sale. Don't use this mailbox for newsletters.
- Xneelo's settings are [port 465 with SSL, or 587](https://xneelo.co.za/help-centre/email/email-settings/). The site never sends without encryption, so 587 only works if the server offers it.
- Render allows ports 465 and 587 [on paid services only](https://render.com/articles/can-i-send-email-over-smtp-from-render).

Xneelo is in South Africa. What that means for privacy: [LEGAL.md](LEGAL.md).
