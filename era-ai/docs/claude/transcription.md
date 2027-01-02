# Transcription (faster-whisper in a Vercel Sandbox)

Footage attached to a VIVI export is transcribed inside the job's own sandbox. No transcription API is used: the audio never leaves Era's Vercel project.

## How a job runs

1. The customer attaches a video in /chat (or sends `media.key` to `POST /api/claude/jobs`). It is uploaded to Era's storage like studio footage.
2. The job is admitted as usual. Credits are charged, and the worst-case cost is reserved, including the longest transcript allowed (`TRANSCRIPT_TOKEN_BUDGET`, 30 minutes of speech). It runs with `transcript_status = 'pending'`.
3. Era starts a Vercel Sandbox (`transcribe-<job id>`, 4 vCPUs, 44-minute timeout, not persistent) and runs `sandbox/transcribe/transcribe.py` in it, detached. The script:
   1. downloads the footage from `GET /api/claude/transcribe/<job>/media`, authorised with a one-time token made for this job (the database keeps only its SHA-256);
   2. extracts the audio with ffmpeg: mono, 16 kHz, 16-bit WAV (a static ffmpeg from `imageio-ffmpeg`);
   3. runs faster-whisper **small** (CPU, int8) with automatic language detection, word timestamps and VAD;
   4. if the detected language is Arabic, transcribes again with **medium**;
   5. posts `{ok, transcript}` (or `{ok: false, error}`) to `POST /api/claude/transcribe/<job>`.
4. Era stores the transcript JSON on the job (`claude_jobs.transcript`). Its text form (`transcriptText()`: one line per segment, `word@start` for every word) goes into the job's input and the cached transcript block of the Claude edit prompt. Then Era makes the Claude call and stops the sandbox.
5. Revisions reuse the stored transcript; nothing is transcribed twice.

**Several main clips** (up to 20, 30 minutes in total): the script downloads each one (`media?clip=<n>`), joins their audio end to end and transcribes once; the result has each clip's span (`clips`). See [README.md](README.md#several-main-clips).

**Failures** (no audio track, longer than 30 minutes, download error, sandbox can't start) fail the job with the reason and refund it. Claude is never called, so nothing is booked. A sandbox that dies without reporting leaves the job running; /admin/claude flags it as stuck after 50 minutes, and closing it there refunds it.

## Speed (measured)

| Where | Clip | Model | Time (incl. loading) |
|---|---|---|---|
| Vercel Sandbox, 4 vCPU | 5 s English | small | 4.4 s |
| Vercel Sandbox, 4 vCPU | 6 s Arabic | small, then medium | 10.5 s |
| Vercel Sandbox, 4 vCPU | install venv + both models (`setup.sh`) | — | 16 s |

Long videos scale roughly with length. On CPU, small runs several times faster than real time and medium about at real time, so a 30-minute Arabic video is the slow case (~30 min).

## Set-up

- **Nothing to configure for it to work.** Vercel functions authenticate to Sandbox with the deployment's OIDC token. Without a snapshot, each job installs the transcriber first (~20 s).
- **Faster starts (recommended):** in /admin/claude → Transcription sandbox → **Prepare transcriber**. It builds a sandbox with the venv and both models (~2.4 GB), saves it as a snapshot that never expires, and records its id (`claude_settings.TRANSCRIBE_SNAPSHOT_ID`). Run it again after changing anything in `sandbox/transcribe/`. If the snapshot ever disappears, jobs fall back to installing.
- `TRANSCRIBE_VCPUS` (optional, default 4, max 8; 2 GB of memory per vCPU).
- **Cost:** Vercel bills Sandbox by active CPU time, memory and data transfer, on the same account. The prep run used 76 s of CPU in total.
- **Mock:** with `MOCK_CLAUDE=true`, no sandbox is started; a fixed English transcript stands in.

## Files

- `sandbox/transcribe/transcribe.py`, `setup.sh`, `requirements.txt` (faster-whisper 1.2.1, imageio-ffmpeg 0.6.0). Run `transcribe.py --local IN OUT` to try a file anywhere.
- `src/lib/claude/sandbox.ts`: starts and stops sandboxes, prepares the snapshot.
- `src/lib/claude/transcript.ts`: the schema, the prompt form and the budget.
- `src/app/api/claude/transcribe/[jobId]/`: the media and callback routes.
- `supabase/migrations/20261019190000_claude_transcripts.sql`.
- Tests:
  - `tests/transcript.test.ts`, which checks the real sandbox output against the schema (`tests/fixtures/transcript-*.json`);
  - `tests/claude-db.test.ts`, which covers the whole flow on PostgreSQL.
