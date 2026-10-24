# Claude integration

VIVI plans edits with Claude: captions, cut lists, motion plans, revisions and reference-video analysis.
Claude returns a JSON plan; it does not render video. Every call goes through a spend governor in the
database, and customers pay with Claude studio credits.

## Switch it on

1. The migration `supabase/migrations/20261019120000_claude_studio.sql` is **applied** (2026-10-19).
2. **Vercel → era-ai → Settings → Environment Variables** (Production; mark the key Sensitive):
   - `ANTHROPIC_API_KEY`: your key.
   - `ANTHROPIC_BASE_URL`: optional, only if you route through a gateway. Must be https.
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

`/chat` runs only on these jobs. A new chat is an export (pick a style: Captions, Hybrid, Full motion or Other edit; shape; optional transcript); every follow-up message is a revision of that export, built on the latest plan. A finished plan shows its title, cuts, captions and notes, with a **Rendering coming soon** panel and a disabled Render button. Out of credits locks the input until credits are added. Older chat links (`/chat/ERA-XXXXXX`) redirect to their project page.

## Not built yet

- A payment provider for the five plans (grants are recorded by hand for now).
- Bring-your-own API keys: the pricing page promises it for Sequence and up, but jobs always run on Era's key and cost credits.
- The renderer that turns a plan into a video.
- Frames for analysis must be https links the caller provides.

## Chat workspace (/chat)

- Layout: the chat with VIVI sits on the left; the editor fills the right. Phones switch between them with Chat / Editor tabs.
- Editor: the existing in-browser timeline (`components/projects/TimelineEditor.tsx`). It opens on VIVI's latest plan (`editFromPlan` in `lib/timeline.ts` maps the plan's source-timed clips and captions onto the timeline). Footage is read locally from the file the customer attached or opened, never re-downloaded, so opening the editor never starts the export's 24-hour deletion clock.
- "Send cut to VIVI" puts the cut list in the chat box. Sending it is an ordinary revision: the first two are free, then 0.5 credits each.
- Before footage is open, the editor shows the plan as Video / Captions / Motion tracks plus the storyboard.
- Messages: up to 20,000 characters in the chat, the REST API and MCP; there is no minimum beyond one character. There is no topic filter of our own; Claude's usage policy still applies. The /create studio (video_jobs) keeps its 4,000-character limit, which is enforced in the database.
- Reading the brief: the system prompt has VIVI interpret tone words ("professional", "cinematic", "hype", "like <creator>"…) from the footage, platform and motion style, using the "Reading the brief" table in the style skills, and state its reading at the start of `notes`. A question rather than an edit returns `{"reply": …}`, shown as a plain answer.
