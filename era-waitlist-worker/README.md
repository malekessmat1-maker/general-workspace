# era-waitlist (waitlist.eraai.live)

The Cloudflare Worker behind https://waitlist.eraai.live: it serves the static page (Workers static assets),
stores sign-ups in D1 (`DB`), runs the Kashier checkout (off), and sends welcome emails.

This folder has the Worker code **as deployed on 2026-12-05**, with the welcome emails. Copy `src/` over the
`src/` of your local `era-waitlist` project before you deploy from it again. Otherwise the emails will be removed.

## Welcome emails (from contact@eraai.live, through Resend)
- **Waitlist:** every new sign-up on `/api/join` gets "You're on the Era AI waitlist" (`src/email.js`).
  Duplicates and bots (honeypot) get nothing.
- **Founding member ($5):** "You're an Era AI founding member", sent once per payment:
  - PayPal link: `POST /api/paypal/ipn` (`src/paypal.js`). The message is checked with PayPal first, must be a
    Completed $5.00 USD payment, and is stored once per transaction in `paypal_payments`. The email goes to the
    waitlist email written in the PayPal note if it's on the list, otherwise to the PayPal email.
    **Needs once:** PayPal → Account Settings → Notifications → Instant payment notifications → Update → Notification
    URL `https://waitlist.eraai.live/api/paypal/ipn`, receive IPN messages: Enabled.
  - Kashier (when enabled): first SUCCESS webhook for an order (`src/checkout.js`).
- Secret `RESEND_API_KEY` is set on the Worker. Without it, nothing is sent and the Worker only logs it.

## Confirmation pages
- `/joined`: shown right after someone joins (replaces the pop-up), and `/joined?already=1` for an email that is already on the list.
  The home page gets a one-line script (added by the Worker as the page is served) that redirects there.
- `/reserved`: shown after the $5 payment. Kashier's return (`/?checkout=returned`) redirects here. For the PayPal link,
  set its return URL in PayPal to `https://waitlist.eraai.live/reserved`.
- The Worker runs before static assets (`run_worker_first`) so it can add that script to the home page.

![Joined](confirmation-joined.png)

## Test and build
```bash
npx esbuild src/worker.js --bundle --format=esm --platform=neutral --outfile=dist/worker.js && node test.mjs
```
