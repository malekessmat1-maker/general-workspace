# Welcome emails

Era sends two automatic welcome emails from **contact@eraai.live**:

| When | Email | Code |
| --- | --- | --- |
| Someone joins the waitlist on `/early-access` (waitlist.eraai.live) | "Welcome to the Era AI waitlist" | `src/app/api/waitlist/route.ts` |
| A customer's first plan payment goes through (Stripe, Kashier or any billing provider) | "Welcome to Era AI — your <plan> plan is active" | `planWelcome` in `src/lib/billing/notices.ts`, sent from `apply_payment` in `src/lib/billing/subscription-events.ts` |

The templates (plain text + HTML) are in `src/lib/email/welcome.ts`.

## Rules

- **Waitlist:** the sign-up still goes to the Era inbox through Web3Forms. After it succeeds, the page calls
  `/api/waitlist`, which sends the welcome. At most one welcome per address per day and 5 requests per visitor per
  10 minutes. Bots that fill in the honeypot get nothing.
- **Paid:** one welcome per subscription, however often the provider re-sends the payment webhook. Renewals and
  upgrades don't send another. It uses the same once-only notification table as the other billing emails
  (`billing.notifications`, kind `welcome`). A failed send never blocks the payment or the credits.
- One-time purchases (credit packs, Priority, API access) don't send a welcome. Only plans do.

## Setup (once)

1. **Verify eraai.live in Resend.** Go to resend.com → Domains → Add domain → `eraai.live`. Add the DNS records it shows
   (SPF/TXT, DKIM CNAME/TXT, and the optional MX for bounces) at your DNS host for eraai.live, then click Verify.
   Add a DMARC record too, e.g. `_dmarc.eraai.live TXT "v=DMARC1; p=none; rua=mailto:contact@eraai.live"`.
2. **Set the environment variables** in Vercel (and in Convex if `ERA_BACKEND=convex`):
   - `RESEND_API_KEY`: your Resend API key (required; without it nothing is sent, only logged).
   - `WELCOME_EMAIL_FROM` (optional): defaults to `Era AI <contact@eraai.live>`.
   - `WELCOME_EMAIL_REPLY_TO` (optional): defaults to `contact@eraai.live`, so replies land in that inbox.
   - Optionally set `EMAIL_FROM=Era AI <contact@eraai.live>` so the other billing emails use the same address.
3. **Apply the migration** `supabase/migrations/20261205120000_welcome_notice.sql` (Supabase SQL editor, or
   `supabase db push`). Until it's applied, payments work as before but the paid welcome is skipped and logged.
   On Convex, deploying the updated `convex/schema.ts` is enough.
4. **Redeploy.** Then join the waitlist with your own address to test, and check Resend → Logs.

Replies go to contact@eraai.live, so that mailbox has to receive mail (Google Workspace, Zoho, or Resend inbound /
Cloudflare Email Routing forwarding to Gmail).

![Both welcome emails](welcome-emails-preview.png)
