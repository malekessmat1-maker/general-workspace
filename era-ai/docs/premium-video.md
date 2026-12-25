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

1. `POST /api/premium/shots` — plan gate, camera move / template ids, start image checks, prompt check (`moderation.ts`: sexual content, minors with sexual or
   violent content, extreme gore, real named people; 1,500 characters), then `server_premium_start` (dedupe by
   `requestId`, payment block, max 3 in flight, spend caps, balance, charge + ledger in one transaction).
2. After the response (`after()`), the shot is submitted to the provider's queue; the returned status and result URLs
   are stored and always used as given.
3. Reading the shot (`GET /api/premium/shots/<id>` or the list) asks the provider for its status when it has had no
   news for 8 s (one reader at a time, `server_premium_touch`). When it's done, the video is downloaded (max 200 MB)
   into storage at `results/<uid>/shots/<id>.mp4` and the shot succeeds. A refusal, a lost request or 15 minutes
   without a result fails it and refunds it.
4. `GET /api/premium/shots/<id>/file` streams the MP4 to its owner (Range supported).

A shot nobody reads is finished (or timed out and refunded) by the background sweep (see below).

Admin: `GET /api/admin/premium` — switch state, caps, estimated spend today / this month, shots in flight.

## Start images (image-to-video)

The panel lets the customer pick one of the photos already added in the assets bar, or choose a new JPG / PNG / WebP
file (up to 8 MB, `MAX_START_IMAGE_BYTES` in `tiers.ts`). It is uploaded with Era's usual upload flow
(`POST /api/uploads` with `purpose: "reference"`, then Vercel Blob client upload or the signed PUT, see
`src/lib/upload-footage.ts` → `uploadReferenceImage`), so it lands at `uploads/<uid>/refs/<day>/…`, and the resulting
key is sent as `imageKey`.

The route checks the key is the customer's own (`uploads/<uid>/…` or `results/<uid>/…`, `.jpg/.jpeg/.png/.webp`, no
`..`; Convex checks the owner prefix again), that it exists and is at most 8 MB, before anything is charged. When the
shot is submitted, the provider gets the image (`src/lib/premium/image.ts`):

- storage that signs links (S3 / R2, `readUrl`): a one-hour presigned link;
- otherwise (Vercel Blob in production, local disk): the object is read from storage (the read is capped at 8 MB), its
  first bytes must be a JPG, PNG or WebP signature, and it is sent inline as `data:<mime>;base64,…`.

An image that can't be read, is too large or isn't one of those types fails the shot, which is refunded. Start images
are offered whenever storage is configured (`startImage` in the availability answer); only with no storage at all is
an `imageKey` refused with 400 `start_image_unsupported`. With an image, the image-to-video model of the tier is used:
on Premium the shape comes from the image, on Ultra the aspect is `auto`.

## Camera moves and templates

Both lists live in `src/lib/premium/tiers.ts` (browser-safe) and are returned by `?availability=1`; each item has an
id, a customer label and a one-line hint.

- **Camera moves** (`preset`): Dolly in, Dolly out, Orbit, Crane up, Drone fly-over, Handheld, Slow motion, Static
  tripod, Product turntable. Each carries an English camera direction; the model gets
  `<customer prompt>\n\nCamera: <direction>` (`composeShotPrompt`). The whole must fit the 1,500-character limit, so
  the customer's own text may be up to `1,500 − direction` characters (`maxPromptChars` per preset in the
  availability answer). Moderation runs on the customer's own text.
- **Templates** (`template`): Product ad, UGC style, Shorts hook, Cinematic b-roll, Real-estate walkthrough. A template
  only sets the panel's defaults (shape, length, suggested quality, suggested camera move) and a prompt scaffold the
  customer edits; nothing about it is applied on the server.

`POST /api/premium/shots` accepts `preset` and `template` ids, refuses unknown ones (400 `invalid_preset` /
`invalid_template`), and `server_premium_start` validates them again against the same lists and stores them on the
row (`premium_shots.preset` / `.template`, optional fields; older rows have neither). The row keeps the customer's own
prompt; the camera direction is added when the shot is sent to the provider. **Neither changes the price**: credits
are always computed in Convex from the tier and the length.

## Background finishing

A Convex cron (`convex/crons.ts` → `convex/premiumSweep.ts`) runs every 2 minutes. When any shot is unfinished it issues
a one-time token and calls `POST {SITE_URL}/api/cron/premium-sweep`; the route claims the token through the gateway
(`server_premium_sweep_claim`) and refreshes up to 20 open shots, so shots finish (or time out and are refunded) even
when nobody keeps the page open. No secret is shared between Convex and Vercel. Needs Convex env `SITE_URL` (set).
