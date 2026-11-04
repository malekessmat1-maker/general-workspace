# Premium AI video shots

Customers on eligible plans make short AI video shots from a prompt (optionally a start image) in two tiers. The code
calls them **Premium** and **Ultra** everywhere a customer can see; which provider model serves a tier lives only in
`src/lib/premium/config.ts` (server-only).

| Tier | Price (display credits) | Lengths | Plan feature (min plan) | Sound |
| --- | --- | --- | --- | --- |
| Premium | 24 a second (5 s = 120, 10 s = 240) | 5, 10 s | `ai_shots` (Sequence) | no |
| Ultra | 40 a second (4 s = 160, 6 s = 240, 8 s = 320) | 4, 6, 8 s | `ai_shots_top` (Feature) | yes |

Admins and unlimited accounts pay 0. Credits are charged when the shot starts and refunded exactly once if it fails
(ledger entries `shot` / `shot_refund`).

## Settings (Next.js server env, e.g. Vercel)

| Variable | Default | Meaning |
| --- | --- | --- |
| `FAL_KEY` | — | fal.ai API key. Sensitive. Every shot spends the prepaid balance. |
| `PREMIUM_VIDEO_ENABLED` | `false` | Must be `true` **and** `FAL_KEY` set, else every `/api/premium/*` route answers 404 and the UI hides the option. |
| `PREMIUM_VIDEO_ADMIN_ONLY` | `true` | Anything but `false` keeps it to admin accounts (404 for others). |
| `PREMIUM_DAILY_USD` | `10` | Cap on estimated provider spend per UTC day. |
| `PREMIUM_MONTHLY_USD` | `30` | Cap per calendar month (UTC). |

The caps add up the estimated cost (list price × seconds, `config.ts`) of every shot created today / this month that
didn't fail. They are checked in the Convex start function (`convex/rpc/premium.ts`), which gets them from the
Next.js route as arguments (Convex can't read Vercel env). Over a cap: refusal `high_demand`, "Premium video is busy
right now, try again later."

Premium shots need the Convex backend (`ERA_BACKEND=convex`); on another backend the routes answer 503.

## How a shot runs

1. `POST /api/premium/shots` — plan gate, prompt check (`moderation.ts`: sexual content, minors with sexual or
   violent content, extreme gore, real named people; 1,500 characters), then `server_premium_start` (dedupe by
   `requestId`, payment block, max 3 in flight, spend caps, balance, charge + ledger in one transaction).
2. After the response (`after()`), the shot is submitted to the provider's queue; the returned status and result URLs
   are stored and always used as given.
3. Reading the shot (`GET /api/premium/shots/<id>` or the list) asks the provider for its status when it has had no
   news for 8 s (one reader at a time, `server_premium_touch`). When it's done, the video is downloaded (max 200 MB)
   into storage at `results/<uid>/shots/<id>.mp4` and the shot succeeds. A refusal, a lost request or 15 minutes
   without a result fails it and refunds it.
4. `GET /api/premium/shots/<id>/file` streams the MP4 to its owner (Range supported).

There is no cron yet: a shot nobody reads stays "running" until it's read again (then it finishes or times out).

Start images: an image the customer already stored (`uploads/<uid>/…` or `results/<uid>/…`, JPG/PNG/WebP). The
provider gets a one-hour presigned link, which only the S3 / R2 drivers can make; on Vercel Blob or local disk start
images are refused with a 400.

Admin: `GET /api/admin/premium` — switch state, caps, estimated spend today / this month, shots in flight.

## Background finishing

A Convex cron (`convex/crons.ts` → `convex/premiumSweep.ts`) runs every 2 minutes. When any shot is unfinished it issues
a one-time token and calls `POST {SITE_URL}/api/cron/premium-sweep`; the route claims the token through the gateway
(`server_premium_sweep_claim`) and refreshes up to 20 open shots, so shots finish (or time out and are refunded) even
when nobody keeps the page open. No secret is shared between Convex and Vercel. Needs Convex env `SITE_URL` (set).
