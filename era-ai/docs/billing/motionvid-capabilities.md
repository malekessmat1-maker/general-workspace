# Motionvid capability assessment

Source: the public documentation at https://motionvid.ai/api-docs, read on 2026-10-15.
Era did **not** call Motionvid, use any Motionvid credits, or open the Motionvid account to write this. Everything under "Documented" was read in the docs, not observed live.

## Verdict

**Motionvid has no enforceable maximum cost.** Generate, edit and render stay **disabled** in the old fixed-price video path, which takes a set number of studio credits up front (`src/lib/billing/capabilities.ts`, `spendingDecision`). Production refuses those requests before anything is sent.

**Capped risk (approved by the owner on 2026-10-15, not switched on yet).** Generate and edit may run through the **billing engine only** (plan credits), under these rules:

- **Before sending:** Era sets aside a floor taken from Motionvid's documented minimums, plus the margin. That's 11 credits for a multi-scene video and 8 for a single graphic.
- **When Motionvid replies:** the reply to the create request carries Motionvid's estimate, while the job is still queued. Era then raises the set-aside amount to that **estimate plus up to 50%**. If the customer can't cover it, or the daily limit would be passed, Era cancels the queued job at once (queued jobs cancel instantly) and the chat says the customer is out of credits.
- **What the customer pays:** the **real cost** Motionvid reports when the video completes (`credits_cost`), and never more than was set aside.
- **If the real cost is higher:** the excess is Era's cost. It is recorded as an overrun incident, and every new job pauses until a person lifts the stop. The customer's account is not frozen.
- **Failed or cancelled videos:** Motionvid reports no cost for these, so the customer is charged nothing. Any cost shows up in the balance cross-check.
- **Daily limit:** a limit across all customers caps what Motionvid can be committed to in a UTC day. Failed or stopped videos keep their whole set-aside counted (Motionvid reports no cost for them), so the limit also covers what they may have cost.
- **Cross-check:** Motionvid's whole-account balance (`credits_remaining`) is compared with what Era recorded, after each job that ran alone and between jobs.
- **Render** (re-export) stays disabled.
- **Off until switched on:** none of this runs until `MOTIONVID_CAPPED_RISK=on` and `MOTIONVID_DAILY_CREDIT_LIMIT` are set (configuration.md), and the billing ledger is installed.

Re-checked in the public docs on 2026-10-15 (no API call):

- **Usage during a job.** The running credit counter added in the changelog of 5 August 2026 is in Motionvid's **editor app** only. The REST API reports `credits_cost` only once a job has completed. There is no REST balance or usage endpoint, and webhooks have no per-scene events. Era therefore can't stop a video at an exact credit count while it's being made. Instead, it never starts one the customer can't cover with the estimate plus the margin.
- **The estimate before sending.** `estimated_credits` is returned only in the 202 reply to the create request. `GET /v1/models` lists `min_credits_to_start` (7 for multi-scene) and `flat_credit_estimate` (5 for `miltos-4`), which Era uses as the floor.
- **Edits.** Edit replies aren't documented to carry an estimate. When one doesn't, Era uses what the edited video really cost, plus the margin. The changelog says edits cost "a fraction of a rebuild".
- **Cancellation.** It is cooperative, and "credits for scenes already generated still apply". What the cancel request returns isn't documented.

## 1. Documented capabilities

| Capability | What the docs say | How Era uses it |
|---|---|---|
| Create a job | `POST /v1/videos` → 202 `{ id, status, model, estimated_credits, estimated_export_minutes (with render: true), credits_remaining }` | Adapter exists (`src/lib/video/motionvid.ts`). Disabled by the spending gate. |
| Cost before starting | `estimated_credits` and `estimated_export_minutes` are **quotes**. The export "is charged on the finished video's real length". `credits_remaining` is the whole account's balance before the job spends anything. | Not a maximum, so it can't be reserved against. |
| Job status | `GET /v1/videos/{id}`: queued → processing (planning/generating/finishing) → rendering → completed / failed / canceled (and awaiting_approval) | Read-only polling is still allowed for jobs already sent. |
| Usage of a finished job | On completed: `credits_cost`, `credits_remaining`, `download_url` (about 15 minutes), `app_url`. `video.completed` webhook carries `creditsCost`. | Would be the authoritative job-specific usage for **completed** jobs only. |
| Failed jobs | `video.failed`: "Only completed work is charged." | Implies a failed job can cost something, but no per-job figure is documented. |
| Cancellation | `POST /v1/videos/{id}/cancel`: queued and paused jobs cancel instantly; in-flight jobs cancel **cooperatively** ("poll until canceled; credits for scenes already generated still apply"). | Era shows "Stopping" and keeps the reservation until the provider confirms. Never shown as instant. |
| Edits | `POST /v1/videos/{id}/edit` → a new job id; "charged for what the edit actually regenerates". Multi-scene only. | Disabled: no cap. |
| Re-render | `POST /v1/videos/{id}/render` → `estimated_export_minutes` (a quote) or 402. | Never called. Disabled: no cap. |
| Export minutes | One per minute of video; a quarter per 15 seconds under a minute on paid plans; 4K and 60 fps count double. | Era stores export allowance in whole quarter-minutes. |
| Webhooks | `video.completed`, `video.failed`, `video.canceled`, `render.completed/failed`; Standard Webhooks headers or legacy `X-MotionVid-Signature`; retried. | Verified and used only as a hint to re-read the job. |
| Errors and limits | 402 insufficient_credits (multi-scene needs ≥ 7 credits to start), 409 too_many_in_flight, 409 not_cancelable, 429, 5xx; 60 requests/min, 5 creates/min. | 402/401/403 are account problems; 409/429 mean "not accepted, retry later"; 5xx or a timeout is **uncertain**. |
| Other reads | `GET /v1/videos` (list, paginated), `GET /v1/videos/{id}/frames` (JPEG stills), `GET /v1/models` (`min_credits_to_start`, `flat_credit_estimate`). | Not used for billing: list fields aren't documented; frames are stills, not a video. |

## 2. Simulated during development (mocks only, never live)

`src/lib/billing/mock-provider.ts` simulates a provider that **does** have what Motionvid lacks, so the accounting could be built and tested:

- a hard cap passed with each request and enforced on usage;
- job-specific usage reports, both cumulative and incremental, final or not;
- idempotent submission by key, and lookup of a job by that key;
- cooperative cancellation that charges one more scene before stopping;
- verified partial videos for stopped or failed jobs;
- refusals (400), busy answers (409/429), timeouts before and after the job was received, missing usage, non-integer usage, and charges above the cap.

None of this says anything about Motionvid's real behaviour.

## 3. Missing capabilities that block safe production use

1. **Enforceable maximum cost (blocker).** There is no request field that caps what a job may spend, and no documented guaranteed maximum, for generate, edit or render. Without it, a job can cost more than any reservation Era makes, and a customer can run past their allowance.
2. **Idempotency key** on `POST /v1/videos` and `/edit`. Without one, a timed-out request can't be retried or matched safely.
3. **Lookup by client reference.** `GET /v1/videos` exists, but its fields aren't documented, so an uncertain submission can't be matched to a job automatically. Era keeps the reservation and asks a person.
4. **Usage for failed and canceled jobs.** `credits_cost` is documented only for completed jobs, yet failed and canceled jobs can be charged. Their reservations would stay held until someone checks the Motionvid dashboard.
5. **Per-job export usage.** No field reports the export minutes a job actually used.
6. **Meaning of `credits_cost`.** It reads as the job's total, but the docs don't say so outright. Era would treat it as a cumulative total and flag any decrease.
7. **Playable partial video.** Nothing documented returns a partial MP4 for a stopped or failed job (`/frames` returns stills). Era will not label stills or a project snapshot as a video.
8. **Guaranteed stop.** Cancellation is cooperative. Disabling the Era interface does not stop a job already running at Motionvid.
9. **Per-customer limits.** All jobs spend from one shared Motionvid account. Era never infers one customer's usage from changes in that shared balance.

## What would unblock it

Motionvid documenting either a per-request spending cap that it enforces (for example a `max_credits` field, with the job stopped and its charges bounded when it is reached), or a guaranteed maximum for an exact operation. Items 2–7 would then be needed to run it without routine manual reconciliation. Until then the gate stays closed. Nothing in Era's settings can open it: it needs a code change after the provider's guarantee is verified.
