# Edit pipeline: timings, alerts, status page, end-to-end probe

## Timings (`src/lib/ops/`)

Every edit records its steps in the uploads bucket, one JSON record per UTC day: `ops/metrics/<YYYY-MM-DD>.json`.

| Step | Measured | Where |
| --- | --- | --- |
| `upload` | first upload start → last upload finish, in the browser | `lib/upload-footage.ts` → `uploadMs` on `POST /api/claude/jobs` |
| `transcribe` | job start → transcript callback (Era Box start-up included) | `claude/service.ts` `complete()` |
| `plan` | transcript in → plan stored (engine or Claude) | `claude/service.ts` `complete()` |
| `edit` | export created → finished (queue + transcribe + plan) | `claude/server.ts` `withEditMetrics` |
| `render` | render started → finished | `render/server.ts` `withRenderMetrics` |

Events carry the job id, the time, ok/failed, the customer-facing error and the clip count; no prompts, names or media.
Recording is best effort and never affects the edit (read-modify-write: two events in the same instant can drop one).

## Alerts

A failed step, or one slower than its threshold (transcribe 60 s, plan 90 s, edit 3 min, render 5 min), emails
`OPS_EMAIL` through `lib/notify.ts` (Resend if `RESEND_API_KEY` is set, otherwise the Convex Gmail SMTP mailer). The
same kind of alert ("failed:render", "slow:edit") goes out at most once per 30 minutes. Thresholds: `metrics-core.ts`.

## Status page

`/admin/status` (admins only): edits per day, average and p90 per step (today and 7 days), recent failures with their
messages, stuck jobs (from `server_claude_admin_overview`), Era Box spend this month (`GET /v1/usage` on the box) and
the engine's health. Linked from `/admin`.

## End-to-end probe

A real edit on the live site as a dedicated probe account (not a customer), through the same public API as the chat:

```bash
scripts/probe/make-fixtures.sh /tmp/probe            # 5 synthetic clips: espeak-ng speech over plain cards
PROBE_SECRET=… node scripts/probe/run.mjs --state probe-state.json --clips /tmp/probe/clip-1.mp4
PROBE_SECRET=… node scripts/probe/run.mjs --state probe-state.json --clips /tmp/probe/clip-1.mp4,…,/tmp/probe/clip-5.mp4
```

`probe-state.json` is a Playwright storage state signed in as the probe account. Record it signed in on https://eraai.live, the
probe's default address; a state recorded on era.eraai.workers.dev only works with `--base https://era.eraai.workers.dev`
(sessions are per address). With `PROBE_SECRET`, the run first
calls `POST /api/internal/probe {action:"topup"}`, which keeps that one account (`PROBE_USER_ID`) at `PROBE_CREDITS`
(default 400) credits. The route answers 404 unless both `PROBE_SECRET` and `PROBE_USER_ID` are set on the Worker.
