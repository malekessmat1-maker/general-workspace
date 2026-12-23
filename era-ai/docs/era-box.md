# Era Box

Era Box is where Era runs its two heavy jobs: **rendering** a plan to MP4 (ffmpeg + Remotion in Chrome) and
**transcribing** footage (faster-whisper). It replaces the direct use of Vercel Sandbox, so Era can run on
Cloudflare Workers (or anywhere else) and still render.

| Driver (`ERA_BOX_DRIVER`) | Where jobs run | Use it for |
| --- | --- | --- |
| `modal` (primary) | One Modal function call, in its own single-use container, per job | Era on Cloudflare Workers. Free monthly Modal credits. |
| `docker` | One container per job on a Docker host, started by the box runner | A VPS later (portable, no vendor). |
| `vercel` | One Vercel Sandbox microVM per job (the original code, unchanged) | Era on Vercel. |

Default when `ERA_BOX_DRIVER` is unset: `vercel` on Vercel; otherwise `modal` if `ERA_BOX_MODAL_URL` is set,
`docker` if `ERA_BOX_URL` is set, else `vercel` (`src/lib/box/select.ts`).

## Architecture

```
 Era (Next.js on Workers / Vercel / a VPS)                         Era Box
 ─────────────────────────────────────────                         ───────
 render/server.ts, claude/server.ts
   └─ getBoxLauncher()  (src/lib/box)
        ├─ vercel  → @vercel/sandbox (src/lib/render/sandbox.ts, src/lib/claude/sandbox.ts)
        ├─ modal   → HTTPS, HMAC-signed ──► box/modal/app.py  `api` (FastAPI)
        │                                      └─ render.spawn(job) / transcribe.spawn(job)
        │                                            a container from box/image/render.Dockerfile /
        │                                            transcribe.Dockerfile; a render hands frame ranges to
        │                                            render_chunk containers and joins them
        └─ docker  → HTTP on a private Docker network, HMAC-signed ──► box/runner (Node, Docker socket)
                                                                     └─ docker run era-box (one per job)

 The job ──► Era's callback routes (public URL, one-time token):
               /api/claude/renders/<id>/{media,progress,callback}, /api/claude/transcribe/<id>{,/media}
         ──► R2/S3: one presigned PUT for its output (renders)
```

The flow is the same for every driver:

1. Era builds the job: the render spec (and any AI images Era generated, as files), the callback URLs with
   the job's **one-time token**, and for renders **one presigned PUT URL** for exactly
   `results/<user>/renders/<render>-<attempt>.mp4` (`src/lib/box/requests.ts`).
2. The launcher starts it and returns its name at once (stored on the job row as `sandbox`).
3. The job downloads its footage from Era (`MEDIA_URL`, bearer token), works, uploads its output, and POSTs
   its result to the callback. Era checks the output really exists in storage at the key it issued.
4. Era stops the job when the result is in (`launcher.stop`); the cron sweep stops stuck ones. Each job has
   a hard timeout (44 minutes from acceptance, inside Era's 50-minute stuck sweep).
5. If a job dies without reporting (timeout, out of memory, crash, or waited too long for a free slot), the
   box reports `{ok:false,error}` to the callback itself, so the customer sees a failure instead of a hang.
   The Docker runner also does this after it (or its host) restarted, and keeps trying while Era can't be reached.

"Prepare renderer / transcriber" in /admin/claude: with `vercel` it saves a snapshot as before. With `modal`
and `docker` everything is baked into the image at build time, so it only checks the box can run the image.

### The job image (`box/image/Dockerfile`)

One image with both stacks, everything installed at build time (this replaces the Vercel snapshots):

- **Render**: `node:22-bookworm-slim`, Chrome's libraries, Remotion 4.0.533 + ffmpeg-static (pinned in
  `sandbox/render/package.json`), Chrome Headless Shell from Remotion's `ensureBrowser()` (Google's build on
  x86-64; on Linux arm64 Remotion's own build, which needs glibc ≥ 2.35: bookworm has 2.36), and the
  prebuilt composition bundle. Runs `sandbox/render/render.mjs` unchanged except: it can upload with a
  presigned `UPLOAD_URL` (instead of a Blob client token), and with `BUNDLE_COPY=1` it copies the prebuilt
  bundle into its work dir (the app dir is read-only for the job user).
- **Transcription**: Python venv with faster-whisper (CTranslate2; float16 on Modal's L4 GPU with the venv's CUDA 12
  cuBLAS/cuDNN 9 wheels, CPU int8 anywhere else; wheels for x86-64 and aarch64),
  `small` and `medium` models cached (`WHISPER_MODELS` build arg), `HF_HUB_OFFLINE=1`. Runs
  `sandbox/transcribe/transcribe.py` unchanged except `WHISPER_THREADS` (the job's CPU limit).
- Both scripts, with `REPORT_UNTIL_MS` (ms since 1970; only the Docker runner sets it), keep trying to reach Era: for the
  footage up to five minutes, for the upload and the report until that time. They exit 4 if a finished result never got
  through. Without it they make one try at the footage and the upload, and a few at the report.
- Entry points: `render` and `transcribe` (`box/image/render.sh`, `transcribe.sh`). Non-root user 10001.
- Build: `docker buildx build --platform linux/amd64,linux/arm64 -f box/image/Dockerfile -t era-box .` from
  `era-ai/`. Size: about 3.5 GB (≈2 GB of it the two Whisper models).

## Isolation guarantees

What a job gets: its spec and input files (read-only), `MEDIA_URL`, `CALLBACK_URL`, `PROGRESS_URL`, its
one-time `JOB_TOKEN`, and for renders `UPLOAD_URL`/`UPLOAD_KEY`/`UPLOAD_CONTENT_TYPE`. Nothing else: no R2
keys, no Supabase/Convex credentials, no Era secrets, no Modal or Docker credentials. Both remote boxes refuse
any other environment variable in a request (an allowlist per job type).

- **Upload URL**: an S3 presigned PUT for one key, `Content-Type` signed in (another type breaks the
  signature), valid at most 50 minutes (`src/lib/box/presign.ts`). Keys outside `results/<user>/` are refused.
- **Callback token**: one-time; a replay or a second report gets 404.
- **Requests to the box**: HMAC-SHA256 with `ERA_BOX_SECRET` over method, path, timestamp, nonce and the body's
  SHA-256; ±5 minutes; nonces are remembered, so a captured request can't be replayed. Signing uses WebCrypto
  (works on Workers). Copies: `src/lib/box/sign.ts`, `box/runner/sign.mjs`, `box/modal/app.py`; a test checks
  all three agree.

**Transcription on Modal** runs from its own slim image (`box/image/transcribe.Dockerfile`: Python, faster-whisper,
CUDA wheels, models; no Node/Chrome/Remotion), on the first free GPU of `ERA_BOX_TRANSCRIBE_GPUS` (default
`L4,A10G,T4`), and its containers are **reused for `ERA_BOX_TRANSCRIBE_REUSE_S` seconds** (default 120; 0 = single-use):
each job still runs as uid 10001 in its own fresh work dir, wiped with `/job` when it ends. Era sends `POST /v1/warm`
when footage starts uploading (at most once per 45 s per Worker), so the job lands on a started container instead of
waiting for one to boot. An idle reused GPU container costs ≈ $0.03 per 2-minute window.

**Modal renders** (`box/modal/app.py`) run from their own slim image (`box/image/render.Dockerfile`: Node, Chrome
Headless Shell, Remotion, ffmpeg and the composition bundle; no Whisper models or CUDA wheels), so a container starts
much sooner. Each job is its own function call with **no Modal secrets** attached. The job process runs as uid 10001
with a clean environment (none of the container's variables), in a fresh temporary work dir; work dir and inputs are
deleted when it ends. Containers are **reused for `ERA_BOX_RENDER_REUSE_S` seconds** (default 120; 0 = single-use),
and Era sends `POST /v1/warm {"kind":"render"}` once the transcript is in (the plan takes a few seconds more; at most
once per 30 s per Worker), so the render the customer asks for next lands on a started container.

A render is drawn in **parallel chunks**: the render's container runs `render.mjs --prepare` (download, cut, the
scenes' media, music, voiceover), then splits the video into parts of about `ERA_BOX_RENDER_CHUNK_S` seconds (default
2: Chrome draws Era's motion scenes at only ~2-12 frames a second per container; at most
`ERA_BOX_RENDER_MAX_CHUNKS` = 24; videos under `ERA_BOX_RENDER_WHOLE_UNDER_S` = 5 s are drawn whole). It
draws the first part itself while `render_chunk` containers
(`ERA_BOX_CHUNK_CPUS` 8 cores / `ERA_BOX_CHUNK_MEMORY_MB` 12288, at most `ERA_BOX_MAX_CHUNK_CONTAINERS` = 32 at once,
kept `ERA_BOX_CHUNK_REUSE_S` = 2 s after a part; one starts in ~3 s) draw the rest, picture only, from a copy of the prepared files. Then
`render.mjs --assemble` joins the pictures as they are (ffmpeg concat, no re-encode), checks the frame count, lays
the cut footage's sound under them once (the composition's only sound, so there is no seam) and finishes the audio,
uploads and reports. A chunk that fails is redrawn by the render's container; if a redraw or the join fails, the
video is drawn whole (`--single`), as before. `ERA_BOX_RENDER_CHUNK_S=0` always draws whole.
`ERA_BOX_WARM_CHUNKS` (default 0) makes a render prewarm start that many chunk containers too.

**Over footage, Chrome draws only the overlay.** Passing the footage through Chrome (decode every frame, hand it to
the page, capture it back) was most of a render's time. With footage, `render.mjs` draws only what goes over it
(captions, pop-ups, cards, scenes) on a transparent page (the `EraOverlay` composition) and ffmpeg lays that over the
cut, picking each footage frame by time as Chrome did (black past the cut's end). Frames whose overlay looks the same
(a caption held between two words, nothing on screen) are drawn once: a frame inside a scene is always its own, a
captions-only frame is keyed by its captions' exact styles (`src/frameKeys.ts`, using `src/captionStyle.ts`, the code
the composition draws captions with; tested bit-identical to drawing every frame). On the probe edit (18.6 s, five
clips, captions) Chrome draws ~240 of 557 frames. Any failure in this path falls back to the old way for that part;
`ERA_OVERLAY=0` turns it off and `ERA_FRAME_KEYS=0` draws every frame. `--prepare` writes how many frames Chrome
will draw (`prep/draw.json`); a render with at most `ERA_BOX_RENDER_WHOLE_DRAWN` (default 420) is drawn whole on
its own, usually prewarmed, container, since starting chunk containers took longer than the drawing (0 = split by
length as before). The footage now keeps the cut's own colours
(the old path's round trip through Chrome shifted them slightly). `ERA_GL` picks Chrome's graphics backend (for the
GPU test, box/bench/gpudraw.py).

**Transcription model server.** A transcription container's prewarm (sent when footage starts uploading) also starts
`transcribe --serve /asr/asr.sock`: one long-lived process that loads the speech model (and CUDA) once and keeps it.
Jobs send it their 16 kHz WAV bytes over the socket and get the words back, so no job pays the ~1.5-2 s of loading
the model; if the server isn't up (or fails) the job loads the model itself, as before (`ERA_BOX_ASR_SERVER=0`
turns it off). It runs as its own uid (10002): a job's process (uid 10001) can reach the socket but not the
server's memory, and the server never sees a job's files; it parses only WAV bytes and keeps nothing between jobs.
After each transcription job every process left running as uid 10001 is killed, so nothing a job started outlives
it in a reused container. Prewarms are at most one per job type every `ERA_BOX_WARM_EVERY_S` seconds (default 20):
five clips uploading at once used to start several GPU containers that then sat idle. The `api` endpoint serves up
to 32 requests at once (`@modal.concurrent`), so a burst of prewarms no longer holds back the job's own start.

Chunk processes get no job environment at all (no token, no URL: they only read Google Fonts). Render and chunk
containers keep access to Modal's API (a render hands out the chunks; a restricted container can't return a
multi-MB chunk: Modal refuses its blob upload with 401); their uid-10001 process never sees the container's
credentials (clean environment, root-only `/proc/1/environ`).
Transcription containers keep `restrict_modal_access=True`. Modal runs containers in gVisor sandboxes. Only the
`api` function has the `era-box` secret. Jobs have normal internet egress (they must reach Era's public URL,
R2 and stock-media hosts).

**Docker** (`box/runner`): the runner is the only component with the Docker socket; the web app talks to it
over a private network and never gets the socket. Each job is a fresh container with: read-only root
filesystem; scratch work dir on a disk volume of its own (or on tmpfs with `ERA_BOX_SCRATCH=tmpfs`); inputs
bind-mounted read-only at `/job`; `--cap-drop ALL`; `no-new-privileges`; user 10001; CPU, memory (no swap), shm and
pids limits; its own bridge network `era-box-jobs` (interface `erabox0`) with inter-container traffic off, which has
no route to the web app's network; public DNS resolvers. The runner deletes the container and its volume as soon as
the job ends. A volume has no size limit of its own, so when the disk has less than `ERA_BOX_MIN_FREE` left the runner
starts no more jobs and stops the running ones, newest first, until there's space. `box/runner/firewall.sh` (on the host, loaded before Docker at every boot) also drops traffic from jobs
to the cloud metadata service, private ranges and the host, except Caddy on 80/443: without it a job can reach
whatever the host can. Verified with a test image: uid 10001, root and `/job` read-only, `CapEff: 0`,
`NoNewPrivs: 1`, no secret variables, the runner unreachable from the job.

**Restarts and lost connections (Docker).** Every accepted job is on disk in `ERA_BOX_JOBS_DIR/<job>/` (its inputs, and
`job.json` with its callback URLs and one-time token, readable by root only and never mounted into a job) until it is
over and Era knows how it ended. When the runner starts again it follows the jobs that are still running, keeps the
waiting ones in the queue, and reports those that were cut off (the host restarted). A job that starts before Era is back
waits for it, and one that finishes while Era can't be reached keeps trying to upload and report until half a minute
before its deadline (`REPORT_UNTIL_MS`, above); if that never works the runner reports a failure. The runner itself keeps
trying for a day.

## Modal set-up (primary)

1. **Secret.** Make a random secret of at least 32 characters (e.g. `openssl rand -hex 32`). Either add it as
   the GitHub repository secret `ERA_BOX_SECRET` (the workflow creates the Modal Secret `era-box` from it), or
   create it once yourself: `modal secret create era-box ERA_BOX_SECRET=<value>`.
2. **Deploy.** Add `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET` (Modal → Settings → API Tokens) as repository
   secrets. `.github/workflows/era-box-modal.yml` deploys on pushes to `claude/vibrant-pascal-ikc1qk` that
   touch `era-ai/box/**` or the job scripts, or by hand (Actions → era-box → Modal → Run workflow). Without
   the tokens it posts a notice and does nothing. By hand: `pip install modal && modal deploy era-ai/box/modal/app.py`.
   The first build takes a while (Chrome, Remotion, the Whisper models); later deploys reuse the layers.
3. **Era** (Worker vars/secrets): `ERA_BOX_DRIVER=modal`, `ERA_BOX_MODAL_URL=https://<workspace>--era-box-api.modal.run`
   (printed by the deploy and in the workflow summary), `ERA_BOX_SECRET` (the same value),
   `ERA_BOX_CALLBACK_BASE=https://eraai.live` (if `NEXT_PUBLIC_SITE_URL` isn't already that), and
   R2: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (the existing storage driver's
   variables; the job's PUT is server-to-server, so no CORS rule is needed for it).
4. Check: /admin/claude → "Prepare renderer" answers "Era Box (modal) image … is ready".

### Cost guard and estimated cost

Set at deploy time (GitHub repository variables of the same name, or the shell running `modal deploy`):

| Variable | Default | |
| --- | --- | --- |
| `ERA_BOX_RENDER_CPUS` / `ERA_BOX_RENDER_MEMORY_MB` | 8 cores (= 16 vCPU) / 16384 | per render container (Remotion draws 16 frames at once) |
| `ERA_BOX_TRANSCRIBE_CPUS` / `ERA_BOX_TRANSCRIBE_MEMORY_MB` | 4 cores / 8192 | per transcription container |
| `ERA_BOX_TRANSCRIBE_GPU` | `L4` | the transcription container's GPU; empty runs it on the CPUs only |
| `ERA_BOX_MAX_RENDERS` / `ERA_BOX_MAX_TRANSCRIBES` | 4 / 4 | concurrent containers; extra jobs wait in Modal's queue |
| `ERA_BOX_WARM_HOURS` | `16-24` | busy hours (UTC, end exclusive, may wrap: `20-2`) for the warm pools below |
| `ERA_BOX_WARM_RENDERS` / `ERA_BOX_WARM_TRANSCRIBES` | 0 / 0 | containers kept started and waiting during the busy hours (an hourly `busy_hours` cron sets `min_containers`; outside the window the pools scale to zero). Off by default: see the cost below |
| `ERA_BOX_MAX_TIMEOUT` | 2700 s | hard cap on minutes per job (Era asks for 44 min) |
| `ERA_BOX_MONTHLY_BUDGET_USD` | 150 | new jobs are refused (503) once the month's estimated spend reaches it |

The estimate is container time × (cores × CPU price + GiB × memory price), using Modal's list prices at the
time of writing (CPU $0.0000131 per core-second, memory $0.00000222 per GiB-second; check modal.com/pricing and
override with `ERA_BOX_CPU_USD_PER_CORE_S` / `ERA_BOX_MEM_USD_PER_GIB_S`). `GET /v1/usage` (signed) shows it.
It is counted when Era stops a job or asks its status, so treat it as an estimate and also set a **workspace
spend limit** in Modal's dashboard (Settings → Usage) as the hard backstop.

| | per container-minute | per hour |
| --- | --- | --- |
| Render (8 cores, 16 GiB) | ≈ $0.0084 | ≈ $0.50 |
| Render chunk (8 cores, 12 GiB) | ≈ $0.0079 | ≈ $0.47 |
| Transcription (L4 + 4 cores, 8 GiB) | ≈ $0.0175 | ≈ $1.05 |
| Endpoint (0.25 core, 256 MB, scales to zero after 60 s) | ≈ $0.0002 while warm | |

Warm pools are billed for every hour they wait: one warm render container for 8 busy hours a day is ≈ $120/month,
one warm transcription container ≈ $250/month. Cold starts are short without them (the transcriber is ~10 s of work
after start-up), so they stay off until traffic justifies them.

Rough per-output figures (at 2 cores; 8 cores costs about the same per video, finished ~4× sooner): a render takes about 2–4 container-minutes per minute of finished video (Chrome
draws every frame), so ≈ $0.005–0.01 per output minute; transcription runs at or faster than real time on
`small` (≈ $0.001–0.002 per footage minute; Arabic re-runs on `medium`, about real time). Modal's Starter
credits (about $30 a month) therefore cover on the order of 10,000 container-minutes.

## Docker set-up (portable alternative)

- **Firewall first**, on the Docker host, so that it's there before any job is, also after a reboot. From `box/runner`,
  as root:
  ```
  install -m 0755 firewall.sh /usr/local/sbin/era-box-firewall
  install -m 0644 era-box-firewall.service /etc/systemd/system/
  systemctl daemon-reload && systemctl enable --now era-box-firewall && systemctl reload era-box-firewall
  ```
  The same commands update it. Docker then doesn't start unless the rules are loaded, so never stop or restart this
  service on a host in use: Docker, and every container, would stop or restart with it. Without systemd, run `firewall.sh`
  before Docker at every boot.
- Images: `docker build -t era-box-runner era-ai/box/runner` and the job image above (`ERA_BOX_IMAGE`, default
  `era-box:latest`).
- Run the runner on a private network shared with the web app only, read-only, with all capabilities dropped,
  the Docker socket, and the jobs dir mounted **at the same path** on host and in the runner (the Docker daemon
  resolves the job's bind mounts on the host):
  ```
  docker run -d --name era-box-runner --network era-private --read-only --cap-drop ALL \
    --security-opt no-new-privileges --restart unless-stopped \
    -v /var/run/docker.sock:/var/run/docker.sock -v /var/lib/era-box/jobs:/var/lib/era-box/jobs \
    -e ERA_BOX_SECRET=… -e ERA_BOX_HOST_ALIASES=<era's domain> --add-host <era's domain>:host-gateway era-box-runner
  ```
  `ERA_BOX_HOST_ALIASES` is how jobs reach Era on this same host, `--add-host` how the runner does (it reports the jobs
  that can't report themselves): give both the same domains, or leave both out if Era is on another host.
  Don't publish the runner's port or the web app's port on the host; only Caddy should listen publicly.
  The jobs dir must be a directory that survives a reboot: accepted jobs are kept there.
- Era: `ERA_BOX_DRIVER=docker`, `ERA_BOX_URL=http://era-box-runner:8080`, `ERA_BOX_SECRET`, R2 as above.

Runner variables: `ERA_BOX_SECRET` (required), `PORT` (8080), `ERA_BOX_IMAGE` (`era-box:latest`),
`ERA_BOX_JOBS_DIR` (`/var/lib/era-box/jobs`), `ERA_BOX_MAX_JOBS` (2), `ERA_BOX_MAX_QUEUE` (20),
`ERA_BOX_RENDER_CPUS`/`_MEMORY` (3 / `6g`), `ERA_BOX_TRANSCRIBE_CPUS`/`_MEMORY` (2 / `6g`; Arabic speech needs up to
4.7 GB), `ERA_BOX_PIDS` (1024), `ERA_BOX_SHM` (`1g`), `ERA_BOX_SCRATCH` (`disk` or `tmpfs`: work files in memory count
against the job's memory limit, and an edit of a few minutes no longer fits), `ERA_BOX_SCRATCH_SIZE` (tmpfs only;
default: the memory limit), `ERA_BOX_MIN_FREE` (disk only, `5g`: the space jobs must leave free), `ERA_BOX_MAX_TIMEOUT`
(2700 s), `ERA_BOX_NETWORK`/`_SUBNET`/`_BRIDGE` (`era-box-jobs`, `172.31.250.0/24`, `erabox0`; another bridge must also be
set for the firewall, in `/etc/default/era-box-firewall`), `ERA_BOX_DNS`
(`1.1.1.1,8.8.8.8`), `ERA_BOX_HOST_ALIASES` (domains that resolve to the host inside jobs, for callbacks
without hairpin NAT), `ERA_BOX_USER` (`10001:10001`, the image's own user: its `/work` belongs to it).

## Moving providers

The contract between Era and a box is small: the signed HTTP API (`POST /v1/jobs`, `GET`/`DELETE
/v1/jobs/:name`, `GET /v1/image`), the job request (`src/lib/box/requests.ts`), and the image's `render` /
`transcribe` entry points with their environment. To add a provider (Fly Machines, RunPod CPU, a k8s Job…):
run the same image, implement those four endpoints (or a driver in `src/lib/box/` that calls the provider's API
directly), keep the isolation rules above, and set `ERA_BOX_DRIVER`. Storage is S3-compatible, so moving from R2
to any S3 bucket is a matter of `S3_*` instead of `R2_*`.

## Files

- `src/lib/box/`: launcher interface (`types.ts`), driver choice (`select.ts`), `vercel.ts`, `remote.ts`
  (modal + docker), job requests (`requests.ts`), presigned upload (`presign.ts`), signing (`sign.ts`).
- `box/modal/app.py`: the Modal app. `.github/workflows/era-box-modal.yml`: its deploy.
- `box/runner/`: the Docker runner (`server.mjs`, `jobs.mjs`, `docker.mjs`, `store.mjs`, `sign.mjs`, `Dockerfile`) and
  its host firewall (`firewall.sh`, `era-box-firewall.service`).
- `box/image/`: the job image.
- `tests/box.test.ts`: driver selection, signing (all three implementations), presign scoping, job validation
  and the container spec. `tests/box-runner.test.ts`: the runner itself, through restarts and with Era unreachable.
  `tests/box-deliver.test.ts`: how the job scripts wait for Era.
