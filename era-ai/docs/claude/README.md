# Claude integration

VIVI plans edits with Claude: captions, cut lists, motion plans, revisions and reference-video analysis.
Claude returns a JSON plan; Era's renderer turns it into an MP4 (see [Rendering](#rendering)). Every Claude
call goes through a spend governor in the database, and customers pay with Claude studio credits.

## Switch it on

1. The migration `supabase/migrations/20261019120000_claude_studio.sql` is **applied** (2026-10-19).
2. **Vercel → era-ai → Settings → Environment Variables** (Production; mark the key Sensitive):
   - Since January 2027 Era's own key is not read here any more: Era's engine plans, and only a customer's own saved key reaches Claude.
     The editor's chat has its own key and switch (`GENESIS_CLAUDE_API_KEY`, `GENESIS_CLAUDE_CHAT`, src/lib/genesis/claude).
   - `MOCK_CLAUDE=true` on Preview, so previews never spend. It overrides the key.
3. Redeploy, then open **/admin/claude** and set **SPEND_CEILING_USD**. Until it is set, every call is refused as "high demand".
4. Give yourself credits there (Adjust), and try one caption-only export (Haiku, the cheapest).

## Models

| Job | Model |
|---|---|
| `full_motion` / `hybrid` export **longer than 30 s** (`durationSeconds`) | `claude-opus-5-5` |
| `caption_only` export, or `focus` captions / cuts / reframe | `claude-haiku-5-5` |
| any other export (incl. motion of 30 s or less, or of unknown length), reference-video analysis | `claude-sonnet-5-5` |
| revision | Haiku unless the request touches motion (graphics, animation, transitions, zooms…), then Sonnet. Never Opus |

The chat reads the attached video's length in the browser; the API takes `durationSeconds` (`duration_seconds`
on the REST API). A wrong length only moves the job between Sonnet and Opus, and the customer pays that
model's credits (1 or 1.5), so it can't be used to get Opus for less.

Effort: Haiku low, Sonnet medium for exports and low otherwise, Opus high. Output budgets: 4K tokens
(16K for an Opus export, 8K for a Sonnet export). Thinking is left at each model's default (adaptive).

## Storyboard approval and rendering

Every finished export or revision includes a **storyboard**: six key moments (time, on-screen text,
what's on screen). Footage exports also get 12 preview stills from the transcription sandbox (saved to
storage, served to the owner by `/api/claude/jobs/<export>/frames/<n>`), and each storyboard frame
shows the nearest one.

- A finished plan is `approval: "awaiting"`. Nothing renders until the customer approves it (chat,
  `POST /api/v1/videos/{id}/approve`, or the MCP tool `approve_video`).
- Only the latest plan of an edit can be approved; approving again changes nothing. An approved plan is
  queued for rendering **once** (the database refuses a render of an unapproved plan). A new render
  needs a revision and a new approval.
- The renderer isn't built yet. It must go through `src/lib/claude/render.ts`: `claimRenders` (approved
  plans only), `finishRender` (stores the export, deletes the source footage), and the sweep's
  `purgeExpiredExports`. See [../storage.md](../storage.md) for retention.

## Cost tracking

- Every Claude call logs one JSON line (`evt: "claude_call"`) with input, cache read and write, output,
  the cache hit ratio and the cost; the same numbers are stored in `claude_usage`.
- The system prompt, the style skills and the transcript carry cache breakpoints; the static prefix is
  well above the 512-token minimum on Haiku, Sonnet and Opus 5.5 (a test checks it). Caches are per
  model, so a revision on Haiku doesn't reuse an export's Opus cache.
- /admin/claude shows the cache hit ratio per model and per call, and **cost per export** this month
  (each export with its revisions, Era's key only), by model and style.

## Credits and plans

Stored in tenths, so 0.5 and 1.5 are exact.

| | Credits |
|---|---|
| Export | 1 |
| Opus export (`full_motion` / `hybrid` longer than 30 s) | 1.5 |
| Revision | free for the first 2 per export, then 0.5 |
| Reference-video analysis | 0.5 |

- Credits are taken when a job is admitted. A job that fails (including a refusal by Claude) is refunded once.
- There is **no free tier**. New accounts have 0 Claude credits.
- Plans (monthly): **Take** $20 → 10 credits, **Scene** $40 → 24, **Sequence** $100 → 64, **Feature** $300 → 200, **Studio** $800 → 540. Credits are the only cap.
- Each payment grants once, by its payment reference (`server_claude_grant_plan`, kind `initial`, `renewal` or `upgrade`). A paid plan event from the billing layer grants automatically (reference `<provider>:<payment id>`); until a provider is connected, record a payment from /admin/claude → Grant plan credits.
- No rollover: the wallet tracks its plan credits (`plan_tenths`). Jobs spend those first. At a renewal they expire (an `expire` ledger row) before the new month is added. Operator adjustments never expire. An upgrade adds the difference between the two plans.
- A refund or chargeback revokes what that payment granted (`server_claude_revoke_payment`), as far as the balance allows.
- Exports per UTC day, by plan: **Take 3, Scene 5, Sequence 10, Feature 25, Studio 60**; 3 for an account with credits but no plan. Failed or cancelled ones don't count. The plan is the live billing subscription, else the plan of a Claude plan grant in the last 35 days (`claude.current_plan`).
- **Studio projects** (/create, the REST API's projects, MCP, made by our team) take credits from the same balance at the same prices: 1 a video, 1.5 for hybrid, full motion and motion graphics from a prompt, whatever the length (`server_create_project`, ledger entry `project`). Unlimited (admin) accounts aren't charged. The old per-minute studio credits are retired. Every remaining old balance was a free sign-up bonus, so none was converted (owner decision: convert by money paid).

## Bring your own key (Sequence and up)

- In Settings → Usage & billing, a customer pastes an Anthropic API key. Era checks it with a free token count, then encrypts it (AES-256-GCM, bound to the user id) with `BYOK_ENCRYPTION_KEY` before storing it in `claude_byok_keys`. Only the ciphertext and the last four characters are stored; the key is never shown again.
- A job for a customer with a usable key runs on that key, straight to api.anthropic.com (not `ANTHROPIC_BASE_URL`). It costs **0 credits** (revisions and analyses too). It is **outside the spend governor** (no ceiling, low-balance mode, daily cap or reservation) and outside the daily export limit. It is still recorded in `claude_jobs` / `claude_usage` with `byok = true`. /admin/claude leaves it out of Era's totals.
- If the plan drops below Sequence, the saved key is kept but not used: jobs go back to credits. A saved key that can't be decrypted is refused, so the customer is never silently charged credits instead.
- `BYOK_ENCRYPTION_KEY`: 32 random bytes, base64 (`openssl rand -base64 32`). Set it in Vercel as Sensitive. Without it, saving a key is off. Rotating it makes saved keys unreadable, so customers must save them again.

## Transcripts

An export can carry an uploaded video instead of a pasted transcript. It is transcribed in its own Vercel Sandbox with faster-whisper (small, word timestamps, automatic language detection; medium for Arabic). The JSON is stored on the job and passed into the edit prompt. No transcription API is used. See [transcription.md](transcription.md).

## Several main clips

A new edit takes **up to 20 main clips** (the takes of one shoot), **30 minutes in total** (`MAX_FOOTAGE_SECONDS`), and
VIVI edits them into **one video**. This works without Era's engine. Code: `src/lib/claude/clips.ts`.

- **Chat composer:** every video attached to a new chat is a main clip. The clip tray shows them (thumbnails,
  drag-to-reorder, "Let Era choose the order" / "Keep my order", N/20). Videos attached later in a chat, and the "B-roll
  footage" item of the + menu, are b-roll as before. Photos are unchanged (use in video / style ref). The Create page
  hands every uploaded video to the chat as a main clip.
- **Request:** `POST /api/claude/jobs` with `clips: [{key, name}]` (2–20, in join order; the first is `media`) and
  `clipOrder: "mine" | "story"` (default `story`). Every clip must be the customer's own upload.
- **Transcription:** the sandbox downloads each clip (`/api/claude/transcribe/<job>/media?clip=<n>`; every answer carries
  `X-Era-Clips` and `X-Era-Clip-Name`), pads each clip's audio to the clip's length (silence for a clip without sound),
  joins them end to end and transcribes once. The transcript records each clip's span (`clips`), and its text form starts
  with one `Clip n: a–b s "name"` line per clip, so the planner (and every revision, from the cached transcript) knows the
  joins. Stills and scene cuts are on the same joined timeline.
- **Planning:** the task tells the planner to use every clip, keep each cut inside one clip, and either keep the
  customer's order or choose the story order. Era then checks the plan (`withEveryClip`): a clip with less than a second
  in the cut is added back (its first lines, up to 15 s, with captions in the plan's style) and the plan's notes say so;
  with "Keep my order" the cuts are put in clip order. Revisions aren't forced (a customer may ask to drop a clip).
- **Rendering and the player:** the render spec says how many clips there are (`sources`) and each piece which clip it is
  cut from (`src`, times inside that clip; a piece across a join is split). The render sandbox downloads each clip
  (`/api/claude/renders/<id>/media?clip=<n>`); the chat's player streams each clip from `/api/claude/footage?jobId=&clip=<n>`.
  Hand-trim isn't offered for an edit of several clips.
- **Credits:** unchanged: one export, whatever the number of clips.
- **Era Box:** `sandbox/transcribe/transcribe.py` and `sandbox/render/render.mjs` changed, so the Modal/Docker image must be
  rebuilt (the Modal workflow deploys on a push that touches them). An old image reads only the first clip.

## B-roll

The customer's own b-roll (the composer's "B-roll footage", or a video dropped into a chat that already has its
footage) uploads as soon as it's added, like a main clip, and goes with the job as `broll: [{key, name, duration?}]`
(up to 10; only with uploaded footage; never one of the main clips). It isn't transcribed or joined.

- **Planner:** `brollInstruction` lists them as "B-roll 1…n" and asks for 2–4 s cutaways (`broll` scenes with
  `media: {kind: "video", query: "B-roll <n>"}`).
- **Render:** `applyStudioMedia` puts each on the scene that names it, else on a cutaway that asked for video, else on
  new cutaways spread across the edit (all of them together about a third of the video at most). The scene's URL is
  `era-media:broll/<n>`: the render job downloads `/api/claude/renders/<id>/media?broll=<n>` with its token,
  re-encodes it (H.264, muted, ≤ 60 s, ≤ 1920 px) and plays it full frame over the cut, so the speaker carries on.
- **Player:** the preview maps it to `/api/claude/footage?jobId=<plan>&broll=<n>`.
- **Revisions** keep the latest b-roll in the thread and add their own.
- **Era's engine:** each b-roll is uploaded to Epoch and sent as `broll` on `/v1/edits`; Epoch's b-roll clips come
  back as "B-roll <n>" cutaways, not as cuts.

## Spend governor

All of this runs in `server_claude_start_job`, under one lock on the month's spend row, so concurrent requests can't jointly pass a limit.

- Before a call, Era counts the input tokens (`count_tokens`) and works out the **worst case**: every input token billed at the cache-write price, plus the whole output budget. That amount is reserved.
- **used** = month spend + reservations. At **≥ 100%** of the ceiling, or if this call would pass it, the call is refused: "Era is seeing high demand right now."
- At **≥ 70%** it is **LOW_BALANCE_MODE**. Opus jobs are queued (credits held), or run on Sonnet now if the request sets `allowDowngrade`. Queued jobs start oldest first from the daily sweep or /admin/claude, once usage is back under 70%.
- **Daily cap** = (ceiling − used) ÷ days left in the month (today included) × 1.5. Today's spend + reservations + this call must fit.
- When a call finishes, its reservation is replaced by the real cost and one row is written to `claude_usage`: tokens (input, output, cache write, cache read), model, cost, outcome.
- If the call times out or gets a 5xx, it may have been billed, so the worst case is recorded (`cost_estimated`). A clear 4xx records $0.

## Prompt caching

The system prompt, the style skills and the transcript each carry a cache breakpoint, in that order. Nothing volatile comes before them, so every job shares the first two, and an export's revisions read its transcript from the cache. `claude_usage` shows cache reads and writes per call.

## Code

- `src/lib/claude/`:
  - `models.ts`: router, effort and output budgets
  - `pricing.ts`: costs
  - `credits.ts`: credits and plans
  - `prompt.ts`: the cached request
  - `service.ts`: admit → call → record
  - `client.ts`: `new Anthropic({ apiKey, baseURL })`
  - `mock.ts`: the simulated Claude
  - `supabase-store.ts`, `server.ts`
- Routes:
  - `POST /api/claude/jobs`
  - `GET /api/claude/jobs/{id}`
  - `GET /api/claude/credits`
  - `POST /api/admin/claude`
  - `/admin/claude`
  - the daily sweep also starts queued jobs
- Tests:
  - `tests/claude.test.ts`, in `npm test`
  - `tests/claude-db.test.ts`, on a real PostgreSQL via `scripts/billing-test-db.sh`, including the service end to end with the mock

## The chat

`/chat` runs only on these jobs. A new chat is an export (pick a style: Captions, Hybrid, Full motion or Other edit; shape; optional transcript); every follow-up message is a revision of that export, built on the latest plan. A finished plan shows its title, cuts, captions and notes, and a **Render video** button (`RenderPanel`): queued → rendering (with a progress bar) → an inline player and **Download MP4**, or the error and **Try again**. Every plan (the export and each revision) renders on its own, so a revised plan can be rendered again. Out of credits locks the input until credits are added. Older chat links (`/chat/ERA-XXXXXX`) redirect to their project page.

## The editor in the chat

The right-hand pane (`src/components/studio/`) plays every plan exactly as the render will draw it: `@remotion/player`
runs the renderer's own scene and caption components (`sandbox/render/src`) over the same spec (`buildRenderSpec`).
`GET /api/claude/preview?jobId=` returns that spec with stock media found and AI images made; footage streams from
`/api/claude/footage` (byte ranges, owner only) and private AI images from `/api/claude/asset`. Before the server
answers (and for Free plans) the spec is built in the browser from the plan. Every new plan or change opens there
automatically; earlier versions are in the version menu, and a timeline item's "Change this with VIVI" puts a request
about that moment in the chat box. "Trim by hand" opens the footage in the manual timeline editor.

A selected DNA (picker in the composer, `/chat?dna=<id>`, `/create?dna=<id>`) adds its brief (`dnaBrief`) to every
request while it's selected.

## Rendering

A plan becomes a video in its own Vercel Sandbox, the same way footage is transcribed. **No credits:** rendering is part of the export credit already charged, and a failed render can be retried for free.

### How a render runs

1. The customer clicks **Render video** under a plan: `POST /api/claude/renders {jobId}`.
2. Era checks the plan is the customer's, finished, and renderable, and builds the **render spec** (`src/lib/render/spec.ts`, pure and deterministic):
   - the shape comes from the export prompt's `Format:` line (9:16 1080×1920, 16:9 1920×1080, 1:1 1080×1080, 4:5 1080×1350); 30 fps;
   - the cut is the plan's `clips` in the plan's order, snapped to whole frames, split wherever a `zoom` overlay starts or ends (each piece carries its punch-in scale, 1.05–1.5, read from "120%" in the description, 1.15 without one);
   - captions, scenes and zooms are mapped from **source** time to the **output** timeline through the cut: over a removed pause they close up, inside a removed stretch they disappear, over repeated footage (a hook) they repeat. Captions never overlap; each word gets its transcript timing when the caption's words line up with the transcript's, else they are spread by length;
   - caption templates map to six styles (Vu Blue, Vu Yellow, Vu Glow, Clean Pop, Karaoke, Minimal); safe areas follow the style skills (9:16: nothing in the top 12% or bottom 18%);
   - overlays: `graphic`/`broll` are full-frame animated scenes in `full_motion` (the footage's audio keeps playing) and cards over the footage in `hybrid`/`other`; `text` overlays are text pops. Only text the plan **quotes** is drawn ('Apple', '70%'); a quote used as a timing cue ("on 'cinematic' at 15.34") and the descriptions themselves never are. Icons (phone, megaphone, heart, tag, burst, arrow, star, box), colours and section-change transitions are picked from the description. Caption-only edits keep only the text pops. An overlay may also carry `media: {kind: "video" | "photo" | "logo", query}`, kept on the scene as `want`.
   - dead air (`tightenClips`, needs the transcript's word timings): in a clip that is at least half speech, a pause over 0.8 s (also before the first word or after the last) shrinks to 0.15 s each side; quieter clips (demos, visual moments) stay exactly as VIVI cut them;
   - sound design (`sfx`, `soundCues`): a whoosh swelling 0.18 s into anything that covers the frame (a section change, a full-frame scene, a cutaway that asked for media), a hit under each text pop, a pop under each card; at least 0.35 s apart, at most 60.
3. **Real media** (`src/lib/render/media.ts`): each distinct request is searched once, at most 40 per render and 30 s in all (the search runs while the customer waits). `video`: Pexels → Pixabay → falls back to a photo; `photo`: Pexels → Pixabay → Openverse (commercial-use licences only); `logo`: Simple Icons (SVG and brand colour, pinned 16.35.0). The result (URL, credit, colour) is stored in the spec before the render is recorded, so a retry renders the same video. Photo and video requests that stock left empty get a free AI image instead (`src/lib/render/generate.ts`: Cloudflare Workers AI Flux.1 Schnell when `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are set, saved to `results/<user>/generated/` keyed by model, shape and request and reused; otherwise a Pollinations.ai image URL. Never logos, at most 3 per render, a photorealistic picture with no text in the video's shape). Era uses no paid image API. A request that finds nothing keeps the scene's old icon/card look. When the plan names a music mood (`music`, which VIVI leaves out for caption-only edits, footage that already has music, or a request for none), `findMusic` picks a CC0 or CC BY track (no share-alike or no-derivatives) of at least 30 s from Openverse (Jamendo, ccMixter, Free Music Archive): the best-ranked one as long as the video, else the longest. The credit goes into the MP4's metadata (`comment`); CC BY asks the customer to credit the artist where they post the video.
4. `server_claude_render_begin` (one lock on the plan's job row) applies the rules below and creates or restarts the render with the SHA-256 of a one-time token.
5. Era starts a sandbox (`render-<id>-<attempt>`, `RENDER_VCPUS` vCPUs, 44-minute timeout) and runs `sandbox/render/render.mjs` in it, detached:
   1. downloads the footage from `GET /api/claude/renders/<id>/media` (the token, only while the render runs);
   2. **ffmpeg** cuts every piece at the output size (scale to cover, centre crop; the punch-in by scaling past the frame), with a light grade (a touch more contrast and colour, light sharpening), exact frame counts and exact-length audio with 12 ms fades, then joins them (one AAC encode, so dozens of cuts don't drift);
   3. downloads each scene's media into the bundle (90 s each; one that fails drops back to the icon/card look);
   4. **Remotion** (Chrome Headless Shell) draws the scenes, cutaways (real media, always full frame: footage and photos with a slow push-in, logos on the brand's colour), text pops (just above the captions, clear of the speaker's face) and captions over the cut and encodes H.264/AAC; ffmpeg then cleans up the creator's voice (rumble filter, noise reduction, EQ, de-essing, compression), lays the music under it (looped to length, faded in and out, about 14 dB under the voice and ducked further while anyone speaks), mixes the sound effects in (synthesised in ffmpeg, so nothing to license; if a step fails it is dropped: clean-up first, then music, then effects) and levels the audio to -14 LUFS (true peak -1.5 dB), copying the picture;
   5. uploads the MP4 straight to the private Blob store at `results/<user>/renders/<id>-<attempt>.mp4` with a client token that can write only that path (video/mp4, 4 GB, 50 minutes). The sandbox never gets `BLOB_READ_WRITE_TOKEN`;
   6. reports progress to `POST …/progress` and the result to `POST …/callback`. Era checks the file is really at that path, marks the render done and stops the sandbox.
6. The chat polls `GET /api/claude/renders/<id>` and plays `GET /api/claude/renders/<id>/file` (owner only, streamed from Blob with Range support; `?download=1` saves it).

### Rules (database)

- **One render per plan** (`claude_renders.plan_job_id` is unique). While it is queued, rendering or done, starting again returns it (repeat clicks never double-run).
- A **failed** render, or one whose file **expired**, starts again on the same row (`attempt` + 1, a new token), free, up to **5 attempts** per plan.
- **2** renders in progress per customer; **`RENDER_MAX_ACTIVE`** (`claude_settings`, default 8) across Era, under Hobby's 10 concurrent sandboxes (transcription shares them); **20** render starts per customer per UTC day.
- The output is capped at **8 minutes** (`MAX_RENDER_SECONDS`): a render must finish inside one 44-minute session. The footage itself can be up to 30 minutes.

### Retention (24 hours)

A finished video is kept **24 hours** (`expires_at`). After that the file route answers 410 and the chat offers **Render again** (free). The daily sweep (`/api/cron/sweep`) marks expired renders, deletes their files from Blob, and fails renders that never reported back (rendering for 50 minutes, or queued for 10) and stops their sandboxes. Because the cron runs daily, a file can stay in Blob up to a day after it stopped being served.

### Retry

- **Customer:** a failed render shows its reason and **Try again** (free, up to 5 attempts per plan). After 5, asking VIVI for a change makes a new plan, which renders on its own.
- **Stuck render:** the daily sweep fails it (then the customer can retry). To unstick one sooner, run the sweep from /admin (it is admin-callable) or set its row to `failed` in SQL.

### Set-up

1. `supabase/migrations/20261022120000_claude_renders.sql` is applied to production (without it the Render button answers "Rendering isn't set up yet").
2. Vercel Blob must be connected (`BLOB_READ_WRITE_TOKEN`); without it rendering is off (503). Sandbox auth is the deployment's OIDC token, as for transcription.
3. Recommended: /admin/claude → **Prepare renderer**. It builds a sandbox with Chrome's libraries, Remotion, ffmpeg, Chrome Headless Shell and the composition bundle and saves it as a snapshot that never expires (`claude_settings.RENDER_SNAPSHOT_ID`). Without it each render installs everything first (a few minutes). Run it again after changing `sandbox/render/` (a changed composition is rebundled automatically, but slower). If the admin request times out (it can take several minutes), run it again.
4. Optional env: `RENDER_VCPUS` (default 4, max 8; 2 GB of memory per vCPU; Hobby allows 4). Optional setting: `RENDER_MAX_ACTIVE`.
5. Recommended env for real footage: `PEXELS_API_KEY` (free, <https://www.pexels.com/api/>) and/or `PIXABAY_API_KEY` (free, <https://pixabay.com/api/docs/>). Both libraries allow commercial use without attribution. Without them, cutaways still get brand logos and Openverse photos (slower, Creative Commons), and a `video` request falls back to a photo. Brand logos are trademarks of their owners; VIVI only asks for one when the customer's words name the brand.
6. `MOCK_CLAUDE=true`: no sandbox and no media search; a render finishes at once as a simulated render with no file (the chat says so).

Fonts (Inter, Anton, Montserrat, Noto Sans Arabic) load from Google Fonts at render time; an Arabic transcript switches captions to Noto Sans Arabic, right to left. Remotion is used under its free license (individuals and companies of up to 3 people); revisit it if Era grows past that.

### Cost (estimate)

Vercel bills Sandbox by active CPU ($0.128 per vCPU-hour), provisioned memory ($0.0212 per GB-hour) and creations; downloads into the sandbox are free. Measured locally (2 vCPUs, the real 16:9 full-motion plan, 42 s of 1080p output): **about 7.6 CPU-minutes per minute of output**, all stages included. On 4 vCPUs that is roughly 4–6 minutes of sandbox time per output minute, so:

| | per minute of output |
|---|---|
| Active CPU (~7.6 vCPU-min) | ~$0.016 |
| Memory (8 GB × ~5 min) | ~$0.014 |
| **Total, with the snapshot** | **~$0.03 (≈ $0.03–0.05)** |
| First renders without the snapshot | + ~$0.02 per render (installing) |

Blob storage is negligible (files live 24 hours). Hobby includes 5 CPU-hours and 420 GB-hours a month (about 40 output minutes of rendering); past that, sandbox creation pauses until the next cycle. Not yet measured on Vercel itself.

### Code

- `src/lib/render/`: `spec.ts` (plan → spec), `media.ts` (stock footage, photos and logos for cutaways), `status.ts` (statuses, idempotency, what the customer sees), `service.ts` (start / progress / complete), `supabase-store.ts`, `sandbox.ts`, `server.ts`
- `sandbox/render/`: `render.mjs` (the pipeline; `node render.mjs --local SPEC IN OUT` renders a file anywhere), `setup.sh`, `package.json` (pinned Remotion 4.0.533, ffmpeg-static 5.3.0), `src/` (the Remotion composition: `Main`, `Captions`, `Scenes`, `Icons`, `fonts`, `types`)
- Routes: `POST/GET /api/claude/renders`, `GET /api/claude/renders/{id}`, `GET …/{id}/file`, and for the sandbox `GET …/{id}/media`, `POST …/{id}/progress`, `POST …/{id}/callback`
- `src/components/chat/RenderPanel.tsx`
- Tests: `tests/render.test.ts` (spec and cut-list math on the real plan, statuses, the service with a fake store), `tests/render-media.test.ts` (media requests, logo matching, footage choice, fallbacks, the time budget, with a fake internet) and `tests/render-db.test.ts` (the SQL functions on PostgreSQL, via `scripts/billing-test-db.sh`)

## Epoch (Era's own engine)

Epoch (malekessmat1-maker/epoch) can plan exports instead of Claude. `src/lib/epoch/`:

- **Switch** (`planner.ts`): `EPOCH_MODE` is everyone's default, `/admin/epoch` sets one customer to another (`profiles.epoch_mode`).
  `off` Claude only · `shadow` Claude plans, Epoch plans the same export afterwards (`after()`), and both go to Epoch's blind
  review as a comparison-only pair (never training data) · `on` Epoch plans, Claude is the fallback when Epoch is down, can't
  read the footage, or can't do a revision yet. Only exports with uploaded, transcribed footage (and their revisions) reach
  Epoch; jobs on a customer's own key stay on Claude.
- **Inside the job runner** (`claude/service.ts`, `EpochHook`): an Epoch plan is stored like Claude's (same credits for the
  customer, $0 Claude cost); renders, storyboard and the timeline editor don't change.
- **Converters** (`convert.ts`): Era's transcript text → Epoch words; Epoch's ETS timeline → Era's plan in source seconds.
- **Client** (`client.ts`): `EPOCH_SERVICE_TOKEN` + `X-Epoch-User` (Epoch ADR-0012), uploads footage straight from storage in
  parts with Era's transcript. Epoch doesn't charge its own credits on these calls (Era already did).
- **Learning from customers** (`/api/epoch/training`, Settings → Profile): off by default. When on, an exported edit Epoch
  drafted is sent to Epoch's `/final` once; Claude's plans never are. Turning it off deletes what was kept.
- **Records**: `public.epoch_runs` (20261027120000_epoch_switch.sql), scoreboard on `/admin/epoch`; blind-review results on
  Epoch's `GET /v1/admin/review/stats`.

To turn it on once Epoch is deployed: set `EPOCH_API_URL`, `EPOCH_SERVICE_TOKEN` (same value on Epoch) and `EPOCH_MODE=shadow`.

### Epoch features: voice, dub, lip sync, languages, export (added 2026-10-27, branch `era/epoch-features`)

All off by default. With no new env vars set the site behaves exactly as before: no new UI renders and nothing is
sent to Epoch (tests: `tests/epoch-features.test.ts`, "without Epoch configured nothing is looked up").

| Feature | What the customer gets | Where |
| --- | --- | --- |
| `voice` | Clone their own voice (consent script, ~10 s recording in the browser, verification), list/delete voices, speech in that voice with a player | Settings → Your voice (tab only when available) |
| `dub` | Dub a VIVI edit of uploaded footage into another language in their own voice | Under a finished plan in the chat |
| `lipsync` | Lip sync on top of a dub; needs the box "This is me on screen, or I have their written consent" (Epoch also enforces `confirm_own_face`) | Same panel |
| `languages` | Epoch's language list (picker for the consent script and dubs) | Voice page, dub panel |
| `export` | "Export with Era's engine" next to Era's render (which stays the default and unchanged). Only for the latest plan of a chat that Epoch itself planned (mode `on`) | Under that plan |
| `editing` | The style library (three cinematic levels, then 5 families × 1,000 styles, searchable), a brand kit (colours, fonts, corner roundness, logo), music (auto / none), caption placement (around the face / top / bottom) and up to 20 clips per edit (the chat's main clips, see [Several main clips](#several-main-clips), also joined on Epoch, always in Era's order so Epoch's timeline is the one Era renders). Used when Epoch plans the export (mode `on`, and the shadow run) | Chat composer (with footage), Create composer (style), Settings → Brand kit |

**When a feature is available** (`src/lib/epoch/features.ts`): Epoch configured and healthy (checked at most every
30 s) · the customer's mode (`profiles.epoch_mode`, else `EPOCH_MODE`) isn't `off` · the feature is enabled in the
customer's override (`profiles.epoch_features`, `/admin/epoch` → "One customer's features") or else `EPOCH_FEATURES` ·
what it needs is enabled (`dub` → `voice` + `languages`; `lipsync` → `dub`) · for `voice`, `dub`, `lipsync`: prices
confirmed or the customer is an admin. Otherwise its UI doesn't render and its routes answer 404 before calling Epoch.

**Server only**: the browser talks to Era's `/api/epoch/*` routes (`src/lib/epoch/routes.ts`); Era calls Epoch with
`EPOCH_SERVICE_TOKEN` and `X-Epoch-User` = the signed-in customer's id, so a customer can only reach their own voices,
assets and jobs. The consent recording is streamed through to Epoch's multipart upload (≤ 4 MB, one part in memory).

| Route | Does |
| --- | --- |
| `GET /api/epoch/languages` | Epoch's languages |
| `GET /api/epoch/voices/consent-script?name=&language=` | The script to read and its signed challenge |
| `GET/POST /api/epoch/voices` | List voices / upload the recording (raw audio body, `X-Voice-Challenge`) and create the voice |
| `GET/DELETE /api/epoch/voices/{id}` | One voice / delete it (withdraws consent; Epoch deletes the sample) |
| `POST /api/epoch/voices/{id}/speech` | Speech in that voice |
| `POST /api/epoch/dubs` | `{ jobId, voiceId, language, lipsync, confirmOwnFace }`; footage goes to Epoch after the response (reusing the asset Epoch planned from when there is one) |
| `POST /api/epoch/exports` | `{ jobId }` |
| `GET /api/epoch/jobs?sourceJobId=`, `GET /api/epoch/jobs/{id}`, `GET /api/epoch/jobs/{id}/download` | Jobs of a plan, one job, a redirect to a fresh signed link (export MP4 / dubbed video) |
| `GET /api/epoch/jobs/{id}/audio` | The owner's finished speech: a redirect to a fresh 15-minute link from Epoch, asked for when play is pressed (`<audio preload="none">`), never stored |
| `POST /api/epoch/webhook` | Epoch's signed events |
| `GET /api/epoch/styles?family=&q=&cursor=&limit=` | A page of Epoch's style library (`editing`) |
| `GET/PUT /api/epoch/brand` | The customer's brand kit / save it (`{ kit }`, `{ kit: null }` removes it and its logo) |
| `GET/POST /api/epoch/brand/logo` | The saved logo (owner only) / upload one (raw PNG, JPEG or WebP body, ≤ 2 MB, bytes checked); stored at `brand/<uid>/logo-<id>.<ext>` |

**Webhooks** (`src/lib/epoch/webhook.ts`): Epoch sends every Era user's events (never an organization's) to one
Era-wide endpoint when **Epoch** has `EPOCH_SERVICE_WEBHOOK_URL=https://<era-domain>/api/epoch/webhook` and
`EPOCH_SERVICE_WEBHOOK_SECRET` set (Epoch PR malekessmat1-maker/epoch#9). The secret must be the **same value(s) on
both sides**: Era's `EPOCH_WEBHOOK_SECRET` = Epoch's `EPOCH_SERVICE_WEBHOOK_SECRET` (32+ characters each; comma
separated while rotating, newest first on Epoch). `Epoch-Signature: t=…,v1=…` is checked against the raw body with
every secret, several `v1=` accepted, constant-time, `|now − t| ≤ 300 s`. Each `Epoch-Event-Id` is applied once, in
the same transaction as the job update (`server_epoch_gen_event`), so a retry after a database error is applied and a
repeat is ignored. The event's top-level `user_id` never picks a user: the job is found by Epoch's job id, and if
`user_id` is present and isn't that job's owner nothing is applied (logged as `epoch_webhook_user_mismatch`). Reading a job asks Epoch only when nothing has updated it
for 15 s (polling fallback); a job that never reached Epoch is failed and refunded after 15 minutes.

**Billing** (`src/lib/epoch/pricing.ts`, OWNER-CONFIRM): Era charges its own credits on the same wallet and ledger as
VIVI jobs (entries `epoch`, `epoch_refund`), when the job is created, and refunds once if it fails. Unlimited (admin)
accounts pay 0; a blocked payment stops paid jobs. Proposed: speech 0.2 / minute of speech, dub 0.2 / minute, lip sync
+1 / minute (1.2 total), cloning and Epoch exports free. `EPOCH_PRICES_CONFIRMED = false` keeps voice/dub/lipsync
admin-only until the owner confirms.

**Database**: `supabase/migrations/20261027180000_epoch_features.sql` (**not applied**): `profiles.epoch_features`,
`public.epoch_jobs`, `public.epoch_webhook_events`, the two ledger entries, `server_epoch_user`,
`server_epoch_set_features`, `server_epoch_gen_*`, `server_epoch_prune_events`, and `server_claude_history` now also
returns `epoch_job_id`. Tested on a throwaway PostgreSQL: `scripts/billing-test-db.sh` (`tests/epoch-db.test.ts`).

**Epoch version**: needs Epoch with PR malekessmat1-maker/epoch#9 (commit af49310): Era's service calls for speech and
dubs aren't billed by Epoch (Era bills its customers), the Era-wide webhook endpoint, and `download_url` on generated
speech/dub assets (15 minutes; Era never stores it).

**Known limits**: captions in other languages aren't built (Era has no caption-language choice yet).

**Editing (`editing`, added 2026-11-20)**: every Epoch edit Era asks for now sends `editorial: true`, `music: "auto"` unless
the request has its own sound (voiceover, an uploaded sound file, "no music") or the customer chose, and the creator's
brand kit when they saved one (its logo uploaded to Epoch as an image asset). A style picked from the library is sent
as `style` (`cap-0042`, `hyb-0398` …); otherwise the base pack for the job's kind, as before. Caption placement goes
into the prompt as the words Epoch reads ("Captions at the top."). Takes: Era uploads every clip to Epoch, calls
`POST /v1/assets/join` (`ordered` = "Keep my order") and edits the joined video with Epoch's own transcript (Epoch needs
its ASR worker for that; without one, the edit falls back to VIVI planning on the main clip). The options are kept on the
job only when `editing` is on for the customer (`/api/claude/jobs` drops them otherwise). Needs Epoch with
`GET /v1/styles/library`, `POST /v1/assets/join` and `keep_order` (Epoch branch claude/vibrant-pascal-ikc1qk).
Database: `supabase/migrations/20261120120000_epoch_editing_brand_kits.sql` (**not applied**) adds `editing` to
`profiles.epoch_features`, `public.brand_kits`, `server_brand_kit_get` / `_set`; Convex: `users.brand_kit` and the same
two functions (`convex/rpc/epoch.ts`). Tests: `tests/epoch-editing.test.ts`.

#### Rollout checklist
1. Review and apply `20261027180000_epoch_features.sql` on a Supabase **branch/preview** database first, then production.
   (The code is safe to deploy before it: without the env vars nothing reads these objects.)
2. Deploy Epoch with PR malekessmat1-maker/epoch#9 (af49310) or later.
3. Generate one webhook secret (32+ characters, e.g. `openssl rand -hex 32`) and set it on **both** sides:
   Era `EPOCH_WEBHOOK_SECRET` and Epoch `EPOCH_SERVICE_WEBHOOK_SECRET`; on Epoch also set
   `EPOCH_SERVICE_WEBHOOK_URL=https://<era preview domain>/api/epoch/webhook`. (Rotation: put the new secret first on
   Epoch and add it to Era's list, then drop the old one from both.)
4. On a **Vercel preview** only: set `EPOCH_API_URL`, `EPOCH_SERVICE_TOKEN`, `EPOCH_MODE=off`, leave `EPOCH_FEATURES`
   empty, set `EPOCH_WEBHOOK_SECRET`. Check a delivery arrives (Epoch's delivery history, or a dub finishing without
   the page asking Epoch).
5. `/admin/epoch`: put the owner's account on mode `shadow` (or `on` to try exports) and give it the features to try.
   Check: Settings → Your voice, record, verify, delete; dub a short clip; export one Epoch-planned plan; the credit
   history (admins are charged 0 — test charges with a non-admin test account given features).
6. Owner confirms the prices → set `EPOCH_PRICES_CONFIRMED = true` (or change them) in `pricing.ts`.
7. Then production: same env vars (and Epoch's webhook URL pointing at the production domain), features for the owner only; widen with `EPOCH_FEATURES` when happy.
   Turning everything off again: empty `EPOCH_FEATURES` and the per-customer overrides, or remove `EPOCH_API_URL`.

## Not built yet

- A payment provider for the five plans (grants are recorded by hand for now).
- Bring-your-own API keys: the pricing page promises it for Sequence and up, but jobs always run on Era's key and cost credits.
- Rendering from the REST API and MCP (they still return `rendering: "coming_soon"`; renders start from the chat).
- Frames for analysis must be https links the caller provides.

## Chat workspace (/chat)

- Layout: the chat with VIVI sits on the left; the editor fills the right. Phones switch between them with Chat / Editor tabs.
- Editor: the existing in-browser timeline (`components/projects/TimelineEditor.tsx`). It opens on VIVI's latest plan (`editFromPlan` in `lib/timeline.ts` maps the plan's source-timed clips and captions onto the timeline). Footage is read locally from the file the customer attached or opened, never re-downloaded, so opening the editor never starts the export's 24-hour deletion clock.
- "Send cut to VIVI" puts the cut list in the chat box. Sending it is an ordinary revision: the first two are free, then 0.5 credits each.
- Before footage is open, the editor shows the plan as Video / Captions / Motion tracks plus the storyboard.
- Messages: up to 20,000 characters in the chat, the REST API and MCP; there is no minimum beyond one character. There is no topic filter of our own; Claude's usage policy still applies. The /create studio (video_jobs) keeps its 4,000-character limit, which is enforced in the database.
- Reading the brief: the system prompt has VIVI interpret tone words ("professional", "cinematic", "hype", "like <creator>"…) from the footage, platform and motion style, using the "Reading the brief" table in the style skills, and state its reading at the start of `notes`. A question rather than an edit returns `{"reply": …}`, shown as a plain answer.
