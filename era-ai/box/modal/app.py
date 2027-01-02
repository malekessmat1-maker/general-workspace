"""Era Box on Modal: ``modal deploy era-ai/box/modal/app.py`` (docs/era-box.md).

One HTTPS endpoint (``api``) takes HMAC-signed job requests from Era (the same API as the Docker runner in
box/runner) and starts each job as its own Modal function call:

    POST   /v1/jobs          start a job                       202 {name, state}
    GET    /v1/jobs/{name}   a job's state                     200 {name, state, detail}
    DELETE /v1/jobs/{name}   stop a job (Era's result is in)   200 {name, state}
    GET    /v1/image         is the job image deployed?        200 {ok, image, id}
    GET    /healthz          liveness (unsigned)               200 {ok: true}

Isolation: every job runs in its own container (render: box/image/render.Dockerfile, transcription:
box/image/transcribe.Dockerfile) with no Modal secrets. Its process runs as uid 10001 with a clean environment: only
the job's callback URLs, its one-time token and, for renders, one presigned upload URL. The work dir and inputs are
wiped when it ends. Containers are kept for a couple of minutes for the next job (``scaledown_window``; each job
still gets fresh, wiped dirs), or are single-use when ERA_BOX_*_REUSE_S is 0. Transcription containers have no
access to Modal's API (``restrict_modal_access``); render and render_chunk containers keep it (a render hands out
frame ranges, a chunk hands back a file larger than a restricted container may return), but their uid-10001
process never sees the container's credentials.
Only the endpoint holds ERA_BOX_SECRET (the Modal Secret ``era-box``).

Fast renders: the render container prepares the job (downloads, cuts the footage, fetches the media), then splits the
video into chunks of about ERA_BOX_RENDER_CHUNK_S seconds; it draws the first itself and ``render_chunk``
containers draw the rest at the same time (picture only, from a copy of the prepared files: no tokens, no URLs).
The pictures are joined as they are (no re-encode) and the cut footage's sound laid under them once. Any chunk that
fails is redrawn by the render container; if joining fails, the video is drawn whole, as before.

Cost guard: CPU/memory per job type, a hard timeout per job, a cap on concurrent containers per job type
(extra jobs wait in Modal's queue, and give up if they'd start too late), and a monthly budget in estimated
USD after which new jobs are refused. All set at deploy time from ERA_BOX_* variables (defaults below).
"""

# (Signed routes are plain Starlette routes in api(), so they never rely on FastAPI reading type hints.)

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import modal

# --- signing (stdlib only) ---
# The Modal copy of src/lib/box/sign.ts: HMAC-SHA256 over METHOD\nPATH\nTIMESTAMP\nNONCE\nSHA256(BODY).
# tests/box.test.ts runs this block and checks it agrees with the TypeScript and runner versions.
import hashlib  # noqa: E402 (the block is self-contained so the test can run it alone)
import hmac
import re
import time
from typing import Any

MAX_SKEW_SECONDS = 300


def sign(secret: str, method: str, path: str, timestamp: str, nonce: str, body: bytes) -> str:
    text = "\n".join([method.upper(), path, timestamp, nonce, hashlib.sha256(body).hexdigest()])
    return hmac.new(secret.encode(), text.encode(), hashlib.sha256).hexdigest()


def verify(secret: str, method: str, path: str, headers: Any, body: bytes, now: float | None = None) -> tuple[str | None, str]:
    """(None, nonce) when the request is good, else (reason, "")."""
    ts, nonce, sig = (headers.get(h) or "" for h in ("x-era-box-timestamp", "x-era-box-nonce", "x-era-box-signature"))
    if not (ts.isdigit() and len(ts) <= 12) or not re.fullmatch(r"[0-9a-f]{16,64}", nonce) or not re.fullmatch(r"[0-9a-f]{64}", sig):
        return "missing", ""
    if abs((now if now is not None else time.time()) - int(ts)) > MAX_SKEW_SECONDS:
        return "stale", ""
    if not hmac.compare_digest(sign(secret, method, path, ts, nonce, body), sig):
        return "bad-signature", ""
    return None, nonce
# --- end signing ---

APP_NAME = "era-box"
# era-ai/: the Docker build context. Only meaningful where the app is deployed from; inside a Modal
# container this file is /root/app.py, which has no parents[2], so fall back instead of crashing on import.
_HERE = Path(__file__).resolve()
ERA_AI = _HERE.parents[2] if len(_HERE.parents) > 2 else _HERE.parent
env = os.environ


def _num(name: str, default: float) -> float:
    try:
        return float(env.get(name) or default)
    except ValueError:
        return default


# Per job type: CPU (Modal cores; 1 core = 2 vCPUs), memory (MiB), concurrent containers.
LIMITS = {
    # Remotion draws one frame per vCPU in parallel (concurrency = VCPUS), so 8 cores render a video about 4x
    # faster than 2 for about the same core-seconds (the cost is per second of use).
    "render": {"cpu": _num("ERA_BOX_RENDER_CPUS", 8.0), "memory": int(_num("ERA_BOX_RENDER_MEMORY_MB", 16384)), "max": int(_num("ERA_BOX_MAX_RENDERS", 4))},
    # Transcription runs faster-whisper on a GPU (float16): five short clips in seconds instead of minutes. The CPUs
    # detect scenes and pull stills in parallel. ERA_BOX_TRANSCRIBE_GPU="" runs it on the CPUs only.
    "transcribe": {"cpu": _num("ERA_BOX_TRANSCRIBE_CPUS", 4.0), "memory": int(_num("ERA_BOX_TRANSCRIBE_MEMORY_MB", 8192)), "max": int(_num("ERA_BOX_MAX_TRANSCRIBES", 4)),
                   "gpu": env.get("ERA_BOX_TRANSCRIBE_GPU", "L4") or None},
}
# A render's chunks: drawn by render_chunk containers alongside the render's own (picture only, no tokens).
# 8 cores: on the live 18 s edit 8-core parts finished in 36 s against 40-45 s on 4 cores, for ~25% more
# core-seconds (≈ +$0.01 a render); ERA_BOX_CHUNK_CPUS=4 trades those seconds back for the cost.
CHUNK_LIMITS = {"cpu": _num("ERA_BOX_CHUNK_CPUS", 8.0), "memory": int(_num("ERA_BOX_CHUNK_MEMORY_MB", 12288)), "max": int(_num("ERA_BOX_MAX_CHUNK_CONTAINERS", 32))}
# Seconds of video per chunk (0 = always draw whole). Chrome draws Era's motion scenes at only ~3-12 frames a second
# per container (2 fps on the heaviest stretches); over footage it now draws only the overlay, each look once
# (render.mjs), so a part's time is mostly Chrome starting up: parts of 2 s (an 18 s edit is 9 parts).
RENDER_CHUNK_S = _num("ERA_BOX_RENDER_CHUNK_S", 2.0)
RENDER_MAX_CHUNKS = int(_num("ERA_BOX_RENDER_MAX_CHUNKS", 24))
RENDER_WHOLE_UNDER_S = _num("ERA_BOX_RENDER_WHOLE_UNDER_S", 5.0)  # shorter videos are drawn whole
# Renders where Chrome draws at most this many frames (render.mjs's prep/draw.json: over footage only the overlay's
# distinct looks are drawn) are drawn whole on the render's own (usually prewarmed) container: a few seconds of
# drawing, where starting chunk containers cost more than it saved (live probe: 33.8 s split in 9, ~6 s of it
# waiting for chunk containers to start). 0 = always split by length as before.
RENDER_WHOLE_DRAWN = int(_num("ERA_BOX_RENDER_WHOLE_DRAWN", 420))
# Helpers: a whole render (render.mjs prepareWithHelpers) is split in time between the render's own container and this
# many render_overlay containers, started with the job: each renders its part of the picture (overlay drawn in Chrome,
# its pieces of the footage downloaded and cut, the one laid over the other) while the render's container renders the
# first part and the sound; the parts are joined by stream copy. One container's Chromes top out at ~25 overlay frames
# a second whatever its cores (benchmark diag), and its encode is CPU-bound, so containers are what scale. Only over
# footage, at least HELPERS_MIN_FRAMES long, and when every scene's media can be fetched by a helper. 0 = off.
OVERLAY_HELPERS = int(_num("ERA_BOX_OVERLAY_HELPERS", 4))
# A helper container stays started this long after drawing or a prewarm (a render's prewarm starts its helpers too:
# a cold helper took 6-15 s to start, longer than its part takes). Idle cost ≈ $0.008 per helper-minute (8 cores, 12 GiB);
# a prewarmed render with 4 helpers costs ≈ $0.02-0.03 in helpers (their work plus HELPER_REUSE_S idle).
HELPER_REUSE_S = int(_num("ERA_BOX_HELPER_REUSE_S", 30))
HELPERS_MIN_FRAMES = int(_num("ERA_BOX_HELPERS_MIN_FRAMES", 150))
GPU_USD_PER_S = {"L4": 0.000222, "T4": 0.000164, "A10G": 0.000306}  # Modal's list prices, for the monthly cost guard
MAX_TIMEOUT = int(_num("ERA_BOX_MAX_TIMEOUT", 45 * 60))
MONTHLY_BUDGET_USD = _num("ERA_BOX_MONTHLY_BUDGET_USD", 150.0)
# Modal's published CPU and memory prices (USD per core-second / GiB-second); used for the budget estimate only.
CPU_USD_PER_CORE_S = _num("ERA_BOX_CPU_USD_PER_CORE_S", 0.0000131)
MEM_USD_PER_GIB_S = _num("ERA_BOX_MEM_USD_PER_GIB_S", 0.00000222)
JOB_UID = 10001
JOB_DIR = Path("/job")
JOB_BIN = Path(env.get("ERA_BOX_BIN") or "/usr/local/bin")  # where the image's render/transcribe entry points are

# Settings the endpoint needs at run time (the module is re-imported in each container without the deploy env).
# Busy hours: keep N containers of each job type started and waiting (no cold start) during a UTC window, e.g.
# "16-24". Off (0) unless the owner sets ERA_BOX_WARM_RENDERS / ERA_BOX_WARM_TRANSCRIBES: an idle warm container is
# billed for its whole reservation (render 8 cores/16 GB ≈ $0.50/h, transcribe L4+4 cores ≈ $1.05/h), docs/era-box.md.
WARM_HOURS = env.get("ERA_BOX_WARM_HOURS") or "16-24"
WARM = {"render": int(_num("ERA_BOX_WARM_RENDERS", 0)), "transcribe": int(_num("ERA_BOX_WARM_TRANSCRIBES", 0))}


def in_warm_window(hour: int, spec: str = WARM_HOURS) -> bool:
    """Whether a UTC hour is inside "start-end" (end exclusive; wraps past midnight, e.g. "20-2")."""
    try:
        start, end = (int(x) % 24 if int(x) != 24 else 24 for x in spec.split("-", 1))
    except ValueError:
        return False
    end = 24 if end == 0 and start > 0 else end
    return start <= hour < end if start < end else (hour >= start or hour < end % 24)


RUNTIME_ENV = {k: str(v) for k, v in {
    "ERA_BOX_WARM_HOURS": WARM_HOURS, "ERA_BOX_WARM_RENDERS": WARM["render"], "ERA_BOX_WARM_TRANSCRIBES": WARM["transcribe"],
    "ERA_BOX_TRANSCRIBE_GPUS": env.get("ERA_BOX_TRANSCRIBE_GPUS") or "L4,A10G,T4",
    "ERA_BOX_TRANSCRIBE_REUSE_S": int(_num("ERA_BOX_TRANSCRIBE_REUSE_S", 120)),
    "ERA_BOX_TRANSCRIBE_GPU": env.get("ERA_BOX_TRANSCRIBE_GPU", "L4"),
    "ERA_BOX_MAX_TIMEOUT": MAX_TIMEOUT, "ERA_BOX_MONTHLY_BUDGET_USD": MONTHLY_BUDGET_USD,
    "ERA_BOX_RENDER_CPUS": LIMITS["render"]["cpu"], "ERA_BOX_RENDER_MEMORY_MB": LIMITS["render"]["memory"],
    "ERA_BOX_TRANSCRIBE_CPUS": LIMITS["transcribe"]["cpu"], "ERA_BOX_TRANSCRIBE_MEMORY_MB": LIMITS["transcribe"]["memory"],
    "ERA_BOX_CPU_USD_PER_CORE_S": CPU_USD_PER_CORE_S, "ERA_BOX_MEM_USD_PER_GIB_S": MEM_USD_PER_GIB_S,
    "ERA_BOX_CHUNK_CPUS": CHUNK_LIMITS["cpu"], "ERA_BOX_CHUNK_MEMORY_MB": CHUNK_LIMITS["memory"],
    "ERA_BOX_MAX_CHUNK_CONTAINERS": CHUNK_LIMITS["max"], "ERA_BOX_RENDER_CHUNK_S": RENDER_CHUNK_S,
    "ERA_BOX_RENDER_MAX_CHUNKS": RENDER_MAX_CHUNKS, "ERA_BOX_RENDER_WHOLE_UNDER_S": RENDER_WHOLE_UNDER_S,
    "ERA_BOX_RENDER_WHOLE_DRAWN": RENDER_WHOLE_DRAWN,
    "ERA_BOX_RENDER_REUSE_S": int(_num("ERA_BOX_RENDER_REUSE_S", 120)), "ERA_BOX_CHUNK_REUSE_S": int(_num("ERA_BOX_CHUNK_REUSE_S", 2)),
    "ERA_BOX_WARM_CHUNKS": int(_num("ERA_BOX_WARM_CHUNKS", 0)), "ERA_BOX_WARM_EVERY_S": int(_num("ERA_BOX_WARM_EVERY_S", 20)),
    "ERA_BOX_ASR_SERVER": env.get("ERA_BOX_ASR_SERVER", "1"),
    "ERA_BOX_OVERLAY_HELPERS": OVERLAY_HELPERS, "ERA_BOX_HELPERS_MIN_FRAMES": HELPERS_MIN_FRAMES, "ERA_BOX_HELPER_REUSE_S": HELPER_REUSE_S,
}.items()}

# Transcription gets its own slim image (no Node/Chrome/Remotion): a fraction of the size, so a GPU container starts
# far sooner, and render changes never rebuild it (box/image/transcribe.Dockerfile).
_T_CONTEXT = ("sandbox/transcribe/requirements.txt", "sandbox/transcribe/setup.sh", "sandbox/transcribe/transcribe.py",
              "box/image/transcribe.sh", "box/image/transcribe.Dockerfile")


def _t_ignore(p: Path) -> bool:
    rel = (p.relative_to(ERA_AI) if p.is_absolute() else p).as_posix()
    if "__pycache__" in rel:
        return True
    return not any(rel == c or rel.startswith(c) or c.startswith(rel + "/") for c in _T_CONTEXT)


transcribe_image = modal.Image.from_dockerfile(
    ERA_AI / "box" / "image" / "transcribe.Dockerfile", context_dir=ERA_AI, ignore=_t_ignore, build_args={"RUN_AS": "root"},
)

# Renders get their own slim image too (no Whisper models, CUDA wheels or Python venv): box/image/render.Dockerfile.
# The full image (box/image/Dockerfile, both stacks) stays for the Docker runner.
_R_CONTEXT = ("sandbox/render/package.json", "sandbox/render/setup.sh", "sandbox/render/render.mjs", "sandbox/render/launch-audio.mjs", "sandbox/render/launch-moves.mjs", "sandbox/render/src/",
              "box/image/render.sh", "box/image/render.Dockerfile")


def _r_ignore(p: Path) -> bool:
    rel = (p.relative_to(ERA_AI) if p.is_absolute() else p).as_posix()
    if "node_modules" in rel or "__pycache__" in rel or "/bundles/" in rel:
        return True
    return not any(rel == c.rstrip("/") or rel.startswith(c) or c.startswith(rel + "/") for c in _R_CONTEXT)


render_image = modal.Image.from_dockerfile(
    ERA_AI / "box" / "image" / "render.Dockerfile", context_dir=ERA_AI, ignore=_r_ignore, build_args={"RUN_AS": "root"}, add_python="3.11",
)
web_image = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]==0.115.12")

app = modal.App(APP_NAME)
jobs = modal.Dict.from_name("era-box-jobs", create_if_missing=True)  # job name -> {call, kind, at}
nonces = modal.Dict.from_name("era-box-nonces", create_if_missing=True)  # nonce -> seen at
usage = modal.Dict.from_name("era-box-usage", create_if_missing=True)  # "YYYY-MM" -> estimated USD

# ── Job validation (the same rules as box/runner/jobs.mjs) ───────────────────

JOB_ENV = {
    "render": {"MEDIA_URL", "CALLBACK_URL", "PROGRESS_URL", "JOB_TOKEN", "UPLOAD_URL", "UPLOAD_KEY", "UPLOAD_CONTENT_TYPE"},
    "transcribe": {"MEDIA_URL", "CALLBACK_URL", "JOB_TOKEN", "MAX_SECONDS"},
}
REQUIRED_ENV = {"render": ("CALLBACK_URL", "JOB_TOKEN", "UPLOAD_URL", "UPLOAD_KEY"), "transcribe": ("MEDIA_URL", "CALLBACK_URL", "JOB_TOKEN")}
URL_ENV = {"MEDIA_URL", "CALLBACK_URL", "PROGRESS_URL", "UPLOAD_URL"}
NAME_RE = re.compile(r"(render|transcribe)-[A-Za-z0-9-]{1,100}")
PART = r"[A-Za-z0-9_-][A-Za-z0-9_.-]{0,100}"
FILE_RE = re.compile(rf"{PART}(/{PART}){{0,3}}")
MAX_FILES, MAX_FILE_BYTES, MAX_INPUT_BYTES = 64, 32 * 1024 * 1024, 48 * 1024 * 1024


def validate_job(body: Any) -> tuple[dict | None, str | None]:
    import base64
    import binascii

    if not isinstance(body, dict):
        return None, "body must be a JSON object"
    kind, name = body.get("kind"), body.get("name")
    if kind not in JOB_ENV:
        return None, "kind must be render or transcribe"
    if not isinstance(name, str) or not NAME_RE.fullmatch(name) or not name.startswith(f"{kind}-"):
        return None, "invalid job name"
    timeout = body.get("timeoutSeconds")
    if not isinstance(timeout, int) or isinstance(timeout, bool) or not 60 <= timeout <= MAX_TIMEOUT:
        return None, f"timeoutSeconds must be 60..{MAX_TIMEOUT}"
    job_env = body.get("env") or {}
    if not isinstance(job_env, dict):
        return None, "env must be an object"
    for k, v in job_env.items():
        if k not in JOB_ENV[kind]:
            return None, f"env {str(k)[:40]} is not allowed for {kind}"
        if not isinstance(v, str) or len(v) > 4096 or any(c in v for c in "\0\r\n"):
            return None, f"env {k} must be a short single-line string"
        if k in URL_ENV and not re.fullmatch(r"https?://\S+", v):
            return None, f"env {k} must be an http(s) URL"
    for k in REQUIRED_ENV[kind]:
        if not job_env.get(k):
            return None, f"env {k} is required for {kind}"
    files = body.get("files") or []
    if not isinstance(files, list) or len(files) > MAX_FILES:
        return None, f"files must be a list of at most {MAX_FILES}"
    out, total, seen = [], 0, set()
    for f in files:
        if not isinstance(f, dict) or not isinstance(f.get("path"), str) or not isinstance(f.get("data"), str):
            return None, "each file needs path and data (base64)"
        path = f["path"]
        if not FILE_RE.fullmatch(path) or any(p in (".", "..") for p in path.split("/")) or path in seen:
            return None, f"invalid file path {path[:60]}"
        seen.add(path)
        try:
            content = base64.b64decode(f["data"], validate=True)
        except (binascii.Error, ValueError):
            return None, f"file {path} isn't base64"
        if len(content) > MAX_FILE_BYTES:
            return None, f"file {path} is too large"
        total += len(content)
        if total > MAX_INPUT_BYTES:
            return None, "the job's files are too large"
        out.append({"path": path, "data": f["data"]})
    if kind == "render" and "spec.json" not in seen:
        return None, "a render needs spec.json"
    return {"name": name, "kind": kind, "env": dict(job_env), "files": out, "timeoutSeconds": timeout}, None


def abnormal_end(timed_out: bool, exit_code: int) -> str | None:
    """A one-line reason for a job that ended without reporting itself, or None (box/runner/jobs.mjs abnormalEnd)."""
    if timed_out:
        return "The job ran out of time and was stopped. Try again."
    if exit_code in (137, -9):
        return "The job ran out of memory and was stopped. Try a shorter video."
    if exit_code == 0:
        return None  # the job reported its own result
    if exit_code == 1:
        # Usually the job already reported its failure (then this second report is refused: the token works once), but
        # a crash before it could report also exits 1, and must not leave the customer's edit waiting.
        return "The job failed. Try again in a minute."
    return f"The job stopped unexpectedly (exit {exit_code})."


def month() -> str:
    return time.strftime("%Y-%m", time.gmtime())


# ── The job containers ───────────────────────────────────────────────────────

def report_failure(job: dict, error: str) -> None:
    """Tells Era a job ended without reporting (timeout, out of memory, crash). Safe to repeat: the token works once."""
    import urllib.error
    import urllib.request

    data = json.dumps({"ok": False, "error": error}).encode()
    for i in range(4):
        req = urllib.request.Request(job["env"]["CALLBACK_URL"], data=data, method="POST",
                                     headers={"Content-Type": "application/json", "Authorization": f"Bearer {job['env']['JOB_TOKEN']}",
                                              "User-Agent": "EraBox/1.0 (+https://era.eraai.workers.dev)"})  # Cloudflare refuses Python-urllib (1010)
        try:
            with urllib.request.urlopen(req, timeout=30):
                return
        except urllib.error.HTTPError as e:
            if 400 <= e.code < 500 and e.code != 429:
                return
        except Exception:
            pass
        time.sleep(2 * 2**i)


def _child_env(work: Path, cpu: float, extra: dict) -> dict:
    """A clean environment: nothing of this container's (Modal task ids, tokens) reaches the job's process."""
    threads = str(max(1, int(cpu * 2)))  # Modal cores are 2 vCPUs each
    return {
        "PATH": "/usr/local/bin:/usr/bin:/bin", "LANG": "C.UTF-8", "NODE_ENV": "production",
        "HOME": str(work), "TMPDIR": str(work / "tmp"), "WORK_DIR": str(work / "run"), "VCPUS": threads, **extra,
    }


def _work_dirs(work: Path) -> None:
    for d in (work, work / "tmp", work / "run"):
        d.mkdir(exist_ok=True)
        os.chown(d, JOB_UID, JOB_UID)
    work.chmod(0o700)


def _run_child(cmd: list[str], child_env: dict, work: Path, deadline: float, trace: list | None = None) -> tuple[int, bool]:
    """Runs one of the image's entry points as uid 10001 until it ends or the deadline; (exit code, timed out).
    With `trace`, its stage lines ("era-render: ...", stderr) are also kept there, for the call's result."""
    import threading

    pipe = {"stderr": subprocess.PIPE, "text": True, "errors": "replace"} if trace is not None else {}
    try:
        proc = subprocess.Popen(cmd, env=child_env, cwd=work, user=JOB_UID, group=JOB_UID, extra_groups=[], **pipe)
    except PermissionError:
        print("era-box: couldn't drop to uid 10001; running the job as the container user")
        proc = subprocess.Popen(cmd, env=child_env, cwd=work, **pipe)
    reader = None
    if trace is not None:
        def read() -> None:
            for line in proc.stderr:
                print(line, end="", file=sys.stderr)
                if line.startswith("era-render:") and len(trace) < 200:
                    trace.append(line.strip()[len("era-render: "):][:200])
        reader = threading.Thread(target=read, daemon=True)
        reader.start()
    try:
        return proc.wait(timeout=max(1.0, deadline - time.time())), False
    except subprocess.TimeoutExpired:
        proc.kill()
        return proc.wait(), True
    finally:
        if reader is not None:
            reader.join(timeout=2)


def chunk_plan(frames: int, fps: float, chunk_s: float = RENDER_CHUNK_S, max_chunks: int = RENDER_MAX_CHUNKS,
               whole_under_s: float = RENDER_WHOLE_UNDER_S, own_weight: float = 1.0) -> list[tuple[int, int]]:
    """Frame ranges (inclusive) for a render: [(0, frames-1)] to draw it whole, else one per container (the first is
    drawn by the render's own container; frames differ so much in cost that a bigger share for its extra cores
    only made it the last to finish)."""
    if frames <= 0 or chunk_s <= 0 or fps <= 0 or frames < whole_under_s * fps:
        return [(0, max(0, frames - 1))]
    n = max(1, min(max_chunks, -(-frames // int(round(chunk_s * fps)))))
    if n <= 1:
        return [(0, frames - 1)]
    weights = [own_weight] + [1.0] * (n - 1)
    total, out, start, acc = sum(weights), [], 0, 0.0
    for i, w in enumerate(weights):
        acc += w
        end = frames - 1 if i == n - 1 else max(start, round(frames * acc / total) - 1)
        out.append((start, end))
        start = end + 1
    return [r for r in out if r[1] >= r[0]]


def _post_progress(job: dict, value: float) -> None:
    import urllib.request

    url = job["env"].get("PROGRESS_URL")
    if not url:
        return
    req = urllib.request.Request(url, data=json.dumps({"progress": round(value, 3)}).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {job['env']['JOB_TOKEN']}",
                                          "User-Agent": "EraBox/1.0 (+https://era.eraai.workers.dev)"})
    try:
        with urllib.request.urlopen(req, timeout=10):
            pass
    except Exception:
        pass


def helper_parts(spec: dict) -> int:
    """How many helpers this render gets (see OVERLAY_HELPERS); 0 when it doesn't qualify."""
    if OVERLAY_HELPERS <= 0 or not spec.get("hasFootage") or spec.get("launch"):
        return 0
    if int(spec.get("durationInFrames") or 0) < HELPERS_MIN_FRAMES:
        return 0
    for scene in spec.get("scenes") or []:
        url = str((scene.get("media") or {}).get("url") or "")
        if url and not url.startswith(("https://", "era-media:")):
            return 0  # a file only this container has (an image Era generated)
    return min(OVERLAY_HELPERS, 8)


def _start_helpers(job: dict, work: Path, deadline: float) -> tuple[dict, list, list]:
    """Starts the render's helpers: each renders a time part of the picture (render.mjs --segment) from the spec and
    the job's footage (MEDIA_URL and JOB_TOKEN only: no callback, progress or upload URL). (Env for render.mjs, the
    calls, the threads that land their parts in work/helpers.)"""
    import threading

    try:
        raw = (JOB_DIR / "spec.json").read_bytes()
        parts = helper_parts(json.loads(raw))
    except Exception:
        return {}, [], []
    media = {k: job["env"][k] for k in ("MEDIA_URL", "JOB_TOKEN") if job["env"].get(k)}
    if parts <= 0 or "MEDIA_URL" not in media:
        return {}, [], []
    folder = work / "helpers"
    folder.mkdir(mode=0o755, exist_ok=True)
    os.chown(folder, JOB_UID, JOB_UID)
    started = time.time()
    calls: list = []

    def land(g: int) -> None:
        # Each helper is started from its own thread, so none waits for the others' start calls (~0.3 s each), and
        # the render's own process doesn't wait for any of them.
        call = None
        try:
            call = render_overlay.spawn({"spec": raw, "part": g, "parts": parts, "deadline": deadline, "env": media})
            calls.append(call)
            out = call.get(timeout=max(1.0, min(deadline, time.time() + 90) - time.time()))
            dest = folder / f"part-{g}.mp4"
            dest.write_bytes(out["mp4"])
            os.chown(dest, JOB_UID, JOB_UID)
            (folder / f"part-{g}.done").touch()
            line = (f"helper {g} landed its part at {time.time() - started:.1f}s (rendered in {out.get('seconds')}s; {len(out['mp4']) // 1024} KiB: "
                    + "; ".join(out.get("trace") or []) + ")")
            job.setdefault("_trace", []).append(line)
            print(f"era-box: {line}")
        except Exception as e:
            print(f"era-box: helper {g} failed ({type(e).__name__}: {str(e)[:160]})")
            (folder / f"part-{g}.failed").touch()
            try:
                if call is not None:
                    call.cancel()
            except Exception:
                pass

    threads = [threading.Thread(target=land, args=(g,), daemon=True) for g in range(1, parts + 1)]
    for t in threads:
        t.start()
    return {"ERA_HELPERS_DIR": str(folder), "ERA_HELPER_PARTS": str(parts)}, [None] * parts, threads


def _render_steps(job: dict, work: Path, child_env: dict, deadline: float) -> tuple[str, float]:
    """A render in steps (render.mjs --prepare, then --chunk/--assemble or --single); (detail, extra USD for chunks)."""
    import io
    import tarfile
    import threading

    started = time.time()
    entry = str(JOB_BIN / "render")
    helper_env, helper_calls, helper_threads = _start_helpers(job, work, deadline)
    code, timed_out = _run_child([entry, "--prepare"], {**child_env, **helper_env}, work, deadline, job.setdefault("_trace", []))
    for t in helper_threads:
        t.join(timeout=1)
    # Helpers are billed for their own containers (about their seconds of drawing, plus starting).
    helper_extra = len(helper_calls) * (12 + HELPER_REUSE_S) * estimate_rate(CHUNK_LIMITS)
    if timed_out or code != 0:
        reason = abnormal_end(timed_out, code)
        if reason:
            report_failure(job, reason)
        return ("timed out" if timed_out else f"prepare exit {code}"), 0.0
    run = work / "run"
    if (run / "prep" / "whole.json").exists():
        # A render it would draw whole anyway: --prepare drew it too, with the overlay drawn while the footage
        # downloaded (render.mjs prepareWhole), and has uploaded it and reported to Era.
        print(f"era-box: rendered whole in prepare in {time.time() - started:.1f}s ({len(helper_calls)} helpers)")
        return f"whole in prepare ({len(helper_calls)} helpers), exit 0", helper_extra
    spec = json.loads((run / "prep" / "spec.json").read_text())["spec"]
    plan = chunk_plan(int(spec.get("durationInFrames") or 0), float(spec.get("fps") or 30))
    try:
        drawn = int(json.loads((run / "prep" / "draw.json").read_text()).get("drawn"))
    except Exception:
        drawn = None
    if drawn is not None and RENDER_WHOLE_DRAWN > 0 and drawn <= RENDER_WHOLE_DRAWN:
        plan = [(0, max(0, int(spec.get("durationInFrames") or 1) - 1))]
    print(f"era-box: prepared in {time.time() - started:.1f}s; {spec.get('durationInFrames')} frames ({drawn} to draw) in {len(plan)} part(s)")

    def single(why: str) -> tuple[str, float]:
        code, timed_out = _run_child([entry, "--single"], child_env, work, deadline, job.setdefault("_trace", []))
        reason = abnormal_end(timed_out, code)
        if reason:
            report_failure(job, reason)
        return f"{why}{'timed out' if timed_out else f'exit {code}'}", 0.0

    if len(plan) <= 1:
        return single("")
    chunks = run / "chunks"
    chunks.mkdir(exist_ok=True)
    os.chown(chunks, JOB_UID, JOB_UID)
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:  # the cut and media are already compressed
        tar.add(run / "prep", arcname="prep")
    prep = buf.getvalue()
    del buf
    tasks = [{"prep": prep, "from": a, "to": b, "deadline": deadline} for a, b in plan[1:]]
    try:
        calls = [render_chunk.spawn(t) for t in tasks]
    except Exception as e:
        print(f"era-box: couldn't start chunk containers ({type(e).__name__}); drawing whole")
        return single("whole after spawn failure: ")
    del tasks, prep
    done = [0]
    lock = threading.Lock()

    def tick() -> None:
        with lock:
            done[0] += 1
            value = 0.25 + 0.7 * done[0] / len(plan)
        # Off this thread: 13 progress posts in a row added ~5 s before the join.
        threading.Thread(target=_post_progress, args=(job, value), daemon=True).start()

    name = lambda i: f"chunk-{i:03d}.mp4"  # noqa: E731
    # The first part here, while the chunk containers draw theirs.
    own = {}

    def draw_own() -> None:
        own["result"] = _run_child([entry, "--chunk", str(plan[0][0]), str(plan[0][1]), f"chunks/{name(0)}"], child_env, work, deadline)
        if own["result"] == (0, False):
            tick()

    t = threading.Thread(target=draw_own)
    t.start()
    failed, chunk_seconds = [], 0.0
    for i, call in enumerate(calls, start=1):
        try:
            out = call.get(timeout=max(1.0, deadline - time.time()))
            (chunks / name(i)).write_bytes(out["data"])
            os.chown(chunks / name(i), JOB_UID, JOB_UID)
            chunk_seconds += float(out.get("seconds") or 0)
            tick()
        except Exception as e:
            print(f"era-box: chunk {i} failed ({type(e).__name__}: {str(e)[:200]})")
            failed.append(i)
            try:
                call.cancel()
            except Exception:
                pass
    t.join()
    extra = (chunk_seconds + CHUNK_REUSE_S * len(calls)) * estimate_rate(CHUNK_LIMITS)
    print(f"era-box: chunks drawn at {time.time() - started:.1f}s ({len(calls)} containers, {chunk_seconds:.0f}s, failed {failed or 'none'})")
    if own.get("result") != (0, False):
        failed.insert(0, 0)
    # A chunk that failed is drawn here instead (one at a time); if one fails here too, the video is drawn whole.
    for i in failed:
        if time.time() > deadline:
            break
        code, timed_out = _run_child([entry, "--chunk", str(plan[i][0]), str(plan[i][1]), f"chunks/{name(i)}"], child_env, work, deadline)
        if timed_out or code != 0:
            detail, _ = single(f"whole after chunk {i} failed: ")
            return detail, extra
    code, timed_out = _run_child([entry, "--assemble", str(len(plan))], child_env, work, deadline)
    if code == 3 and not timed_out:  # the join didn't come out right (render.mjs checked it): draw it whole
        detail, _ = single("whole after join failed: ")
        return detail, extra
    reason = abnormal_end(timed_out, code)
    if reason:
        report_failure(job, reason)
    print(f"era-box: render finished in {time.time() - started:.1f}s")
    return f"{len(plan)} parts, {'timed out' if timed_out else f'exit {code}'}", extra


# The transcription model server (sandbox/transcribe/transcribe.py --serve): one per transcription container, started
# by the prewarm (or the first job), so a job never waits for the model to load or CUDA to start. It runs as its own
# uid (ASR_UID): a job's process (JOB_UID) can reach its socket but not its memory, and it never sees a job's files;
# it is sent the job's WAV bytes. ERA_BOX_ASR_SERVER=0 turns it off (each job loads the model itself, as before).
ASR_UID = 10002
ASR_DIR = Path("/asr")
ASR_SOCKET = ASR_DIR / "asr.sock"
ASR_ON = env.get("ERA_BOX_ASR_SERVER", "1") != "0"
_asr: dict = {"proc": None}


def _gpu_env() -> dict:
    return {k: os.environ[k] for k in ("LD_LIBRARY_PATH", "NVIDIA_VISIBLE_DEVICES", "NVIDIA_DRIVER_CAPABILITIES",
                                       "CUDA_VISIBLE_DEVICES") if os.environ.get(k)}


def ensure_asr_server() -> str | None:
    """The model server's socket path (starting the server if it isn't running), or None when it is off or can't run."""
    if not ASR_ON:
        return None
    proc = _asr.get("proc")
    if proc is not None and proc.poll() is None:
        return str(ASR_SOCKET)
    try:
        ASR_DIR.mkdir(mode=0o755, exist_ok=True)
        ASR_DIR.chmod(0o755)
        os.chown(ASR_DIR, ASR_UID, ASR_UID)
        ASR_SOCKET.unlink(missing_ok=True)
        senv = {"PATH": "/usr/local/bin:/usr/bin:/bin", "LANG": "C.UTF-8", "HOME": str(ASR_DIR), "TMPDIR": str(ASR_DIR),
                "MODEL_DIR": "/opt/era-models", "VENV": "/opt/era-transcribe", "HF_HUB_OFFLINE": "1",
                "PYTHONDONTWRITEBYTECODE": "1", "WHISPER_THREADS": str(max(1, int(LIMITS["transcribe"]["cpu"] * 2))),
                "MAX_SECONDS": "1800", **_gpu_env()}
        _asr["proc"] = subprocess.Popen([str(JOB_BIN / "transcribe"), "--serve", str(ASR_SOCKET)], env=senv, cwd=ASR_DIR,
                                        user=ASR_UID, group=ASR_UID, extra_groups=[], start_new_session=True)
        print("era-box: transcription model server starting")
        return str(ASR_SOCKET)
    except Exception as e:  # never in the way of a job: it loads the model itself
        print(f"era-box: model server not started: {type(e).__name__}: {str(e)[:200]}")
        _asr["proc"] = None
        return None


def kill_uid(uid: int) -> int:
    """Ends every process left running as `uid` (a job's leftovers must not outlive it in a reused container)."""
    import signal

    killed = 0
    for pid in os.listdir("/proc"):
        if not pid.isdigit():
            continue
        try:
            if os.stat(f"/proc/{pid}").st_uid == uid:
                os.kill(int(pid), signal.SIGKILL)
                killed += 1
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            pass
    return killed


def run_job(job: dict) -> dict:
    import base64

    kind = job["kind"]
    started = time.time()
    deadline = float(job["deadline"])
    work = Path(tempfile.mkdtemp(prefix="era-box-"))
    limits = LIMITS[kind]
    extra_usd = 0.0

    def done(detail: str) -> dict:
        # trace: the render's stage lines, for diagnostics (the call's result only; Era reads name/detail/seconds).
        return {"name": job["name"], "detail": detail, "seconds": round(time.time() - started), "extra_usd": round(extra_usd, 5),
                "trace": job.get("_trace") or []}

    try:
        if deadline - time.time() < min(300, job["timeoutSeconds"] / 2):
            report_failure(job, "Era is busy right now, so this job couldn't start in time. Try again in a few minutes.")
            return done("expired in queue")
        shutil.rmtree(JOB_DIR, ignore_errors=True)
        JOB_DIR.mkdir(mode=0o755)
        for f in job["files"]:
            dest = (JOB_DIR / f["path"]).resolve()
            if JOB_DIR.resolve() not in dest.parents:
                raise ValueError("bad path")
            dest.parent.mkdir(parents=True, exist_ok=True, mode=0o755)
            dest.write_bytes(base64.b64decode(f["data"]))
            dest.chmod(0o444)
        _work_dirs(work)
        threads = str(max(1, int(limits["cpu"] * 2)))
        child_env = _child_env(work, limits["cpu"], {
            "MODEL_DIR": "/opt/era-models", "VENV": "/opt/era-transcribe", "HF_HUB_OFFLINE": "1", "PYTHONDONTWRITEBYTECODE": "1",
            **({"SPEC_PATH": str(JOB_DIR / "spec.json"), "BUNDLE_COPY": "1", "ERA_STARTED_MS": str(int(started * 1000)),
                "ERA_WHOLE_DRAWN": str(RENDER_WHOLE_DRAWN)}
               if kind == "render" else {"WHISPER_THREADS": threads}),
            # the GPU's driver libraries and device selection (set by Modal in a GPU container)
            **_gpu_env(),
            **({"ERA_ASR_SOCKET": sock} if kind == "transcribe" and (sock := ensure_asr_server()) else {}),
            **job["env"],
        })
        if kind == "render" and any(f["path"] == "overlays.json" for f in job["files"]):
            # An editable project's overlays (render.mjs --overlays): one process, no helpers or chunks; asked for on
            # demand when a customer exports a project, never part of a render.
            code, timed_out = _run_child([str(JOB_BIN / "render"), "--overlays"], child_env, work, deadline, job.setdefault("_trace", []))
            kill_uid(JOB_UID)
            reason = abnormal_end(timed_out, code)
            if reason:
                report_failure(job, reason)
            return done("overlays " + ("timed out" if timed_out else f"exit {code}"))
        if kind == "render":
            detail, extra_usd = _render_steps(job, work, child_env, deadline)
            return done(detail)
        code, timed_out = _run_child([str(JOB_BIN / kind)], child_env, work, deadline)
        kill_uid(JOB_UID)
        reason = abnormal_end(timed_out, code)
        if reason:
            report_failure(job, reason)
        return done("timed out" if timed_out else f"exit {code}")
    except Exception as e:  # set-up failed: tell Era rather than leave the job hanging
        print(f"era-box: job set-up failed: {type(e).__name__}: {str(e)[:200]}")
        report_failure(job, "The job couldn't be started. Try again.")
        return done("failed to start")
    finally:
        shutil.rmtree(work, ignore_errors=True)
        shutil.rmtree(JOB_DIR, ignore_errors=True)


def draw_chunk(task: dict) -> dict:
    """One chunk of a render (frames task["from"]..task["to"], picture only) from the prepared files in task["prep"].
    The process gets no job environment at all: no tokens, no URLs (it only reads Google Fonts)."""
    import io
    import tarfile

    started = time.time()
    work = Path(tempfile.mkdtemp(prefix="era-chunk-"))
    try:
        _work_dirs(work)
        run = work / "run"
        with tarfile.open(fileobj=io.BytesIO(task["prep"]), mode="r") as tar:
            members = [m for m in tar.getmembers() if (m.isfile() or m.isdir()) and m.name.split("/")[0] == "prep"
                       and ".." not in m.name.split("/") and not m.name.startswith("/")]
            tar.extractall(run, members=members)
        for root, dirs, files in os.walk(run):
            for x in dirs + files:
                os.chown(os.path.join(root, x), JOB_UID, JOB_UID)
        child_env = _child_env(work, CHUNK_LIMITS["cpu"], {"BUNDLE_COPY": "1"})
        a, b = int(task["from"]), int(task["to"])
        deadline = min(float(task.get("deadline") or time.time() + 600), time.time() + 900)
        code, timed_out = _run_child([str(JOB_BIN / "render"), "--chunk", str(a), str(b), "chunk.mp4"], child_env, work, deadline)
        if timed_out or code != 0:
            raise RuntimeError(f"chunk {a}-{b} {'timed out' if timed_out else f'exit {code}'}")
        data = (run / "chunk.mp4").read_bytes()
        print(f"era-box: chunk {a}-{b} drawn in {time.time() - started:.1f}s ({len(data) // 1024} KiB)")
        return {"data": data, "seconds": round(time.time() - started, 1)}
    finally:
        shutil.rmtree(work, ignore_errors=True)


def render_segment(task: dict) -> dict:
    """A helper: time part task["part"] of task["parts"] of a whole render, picture only (render.mjs --segment), from
    the render's spec and its footage (task["env"]: MEDIA_URL and JOB_TOKEN, nothing else of the job)."""
    started = time.time()
    work = Path(tempfile.mkdtemp(prefix="era-part-"))
    try:
        _work_dirs(work)
        spec = work / "spec.json"
        spec.write_bytes(task["spec"])
        os.chown(spec, JOB_UID, JOB_UID)
        media = {k: v for k, v in (task.get("env") or {}).items() if k in ("MEDIA_URL", "JOB_TOKEN") and isinstance(v, str)}
        child_env = _child_env(work, CHUNK_LIMITS["cpu"], {"BUNDLE_COPY": "1", "SPEC_PATH": str(spec), **media})
        g, n = int(task["part"]), int(task["parts"])
        deadline = min(float(task.get("deadline") or time.time() + 300), time.time() + 300)
        out = work / "part.mp4"
        trace: list = []
        code, timed_out = _run_child([str(JOB_BIN / "render"), "--segment", str(g), str(n), str(out)], child_env, work, deadline, trace)
        if timed_out or code != 0:
            raise RuntimeError(f"part {g} {'timed out' if timed_out else f'exit {code}'}")
        data = out.read_bytes()
        print(f"era-box: part {g}/{n} rendered in {time.time() - started:.1f}s ({len(data) // 1024} KiB)")
        return {"mp4": data, "seconds": round(time.time() - started, 1), "trace": trace}
    finally:
        shutil.rmtree(work, ignore_errors=True)


# Transcription: any of these GPUs (the first free one), so a job never queues for one model of card.
TRANSCRIBE_GPUS = [g for g in (env.get("ERA_BOX_TRANSCRIBE_GPUS") or "L4,A10G,T4").split(",") if g.strip()]
# Containers are reused for a few minutes (each job still gets fresh, wiped /job and work dirs and runs as uid 10001),
# so back-to-back edits and a prewarm (POST /v1/warm: transcription when footage starts uploading, a render when the
# plan is being written) skip the cold start. An idle container is billed until it scales down: 120 s of an idle GPU
# ≈ $0.03, of an idle render container ≈ $0.02, of a chunk container (2 s) ≈ $0.0001. 0 = single-use.
TRANSCRIBE_REUSE_S = int(_num("ERA_BOX_TRANSCRIBE_REUSE_S", 120))
RENDER_REUSE_S = int(_num("ERA_BOX_RENDER_REUSE_S", 120))
CHUNK_REUSE_S = int(_num("ERA_BOX_CHUNK_REUSE_S", 2))  # a chunk container starts in ~3 s anyway; idle time is cost
WARM_CHUNKS = int(_num("ERA_BOX_WARM_CHUNKS", 0))  # chunk containers a render prewarm also starts (0: they start cold)
WARM_EVERY_S = max(1, int(_num("ERA_BOX_WARM_EVERY_S", 20)))  # at most one prewarm per job type in this many seconds


def _job_function(kind: str):
    lim = LIMITS[kind]
    opts: dict = {"gpu": lim.get("gpu"), "single_use_containers": True}
    reuse = TRANSCRIBE_REUSE_S if kind == "transcribe" else RENDER_REUSE_S
    if kind == "transcribe":
        opts["image"] = transcribe_image
        if lim.get("gpu"):
            opts["gpu"] = [lim["gpu"], *[g for g in TRANSCRIBE_GPUS if g != lim["gpu"]]]
    else:
        opts["image"] = render_image
    if reuse > 0:
        opts["single_use_containers"] = False
        opts["scaledown_window"] = reuse
    return app.function(
        name=kind, cpu=lim["cpu"], memory=lim["memory"], timeout=MAX_TIMEOUT + 120, max_containers=lim["max"],
        # A render hands its chunks to render_chunk containers, so it may call Modal (its uid-10001 process can't).
        restrict_modal_access=kind != "render", env=RUNTIME_ENV, **opts,
    )


def _warm(job: dict) -> dict | None:
    """A prewarm: the container is now started and waits (a moment, so several prewarms start several containers)."""
    if not job.get("warm"):
        return None
    if job.get("kind") == "transcribe":
        ensure_asr_server()  # the model loads now, while the footage is still uploading
    if job.get("kind") == "render" and OVERLAY_HELPERS > 0 and not job.get("helper"):
        try:  # the render's helpers start now too (held a moment so each is its own container)
            for _ in range(OVERLAY_HELPERS):
                render_overlay.spawn({"warm": True, "helper": True, "hold": 3})
        except Exception as e:
            print(f"era-box: helpers not prewarmed ({type(e).__name__})")
    time.sleep(min(5.0, float(job.get("hold") or 0)))
    return {"name": "warm", "detail": "warm", "seconds": 0}


@_job_function("render")
def render(job: dict) -> dict:
    return _warm(job) or run_job(job)


@_job_function("transcribe")
def transcribe(job: dict) -> dict:
    return _warm(job) or run_job(job)


# Not restrict_modal_access: a restricted container can't hand back an output over Modal's small-object limit (its
# blob upload is refused with 401), and a chunk is a few MB. Its uid-10001 process still gets no job environment.
@app.function(name="render_chunk", image=render_image, cpu=CHUNK_LIMITS["cpu"], memory=CHUNK_LIMITS["memory"], timeout=20 * 60,
              max_containers=CHUNK_LIMITS["max"], restrict_modal_access=False, env=RUNTIME_ENV,
              **({"single_use_containers": False, "scaledown_window": CHUNK_REUSE_S} if CHUNK_REUSE_S > 0 else {"single_use_containers": True}))
def render_chunk(task: dict) -> dict:
    return _warm(task) or draw_chunk(task)


# Same image and size as a chunk container; kept started HELPER_REUSE_S after use or a prewarm.
@app.function(name="render_overlay", image=render_image, cpu=CHUNK_LIMITS["cpu"], memory=CHUNK_LIMITS["memory"], timeout=10 * 60,
              max_containers=CHUNK_LIMITS["max"], restrict_modal_access=False, env=RUNTIME_ENV,
              **({"single_use_containers": False, "scaledown_window": HELPER_REUSE_S} if HELPER_REUSE_S > 0 else {"single_use_containers": True}))
def render_overlay(task: dict) -> dict:
    return _warm(task) or render_segment(task)


FUNCTIONS = {"render": render, "transcribe": transcribe}


if any(WARM.values()):
    @app.function(image=web_image, cpu=0.125, memory=128, env=RUNTIME_ENV, timeout=120, schedule=modal.Cron("0 * * * *"))
    def busy_hours() -> dict:
        """Hourly: inside the busy window keep the warm pools started, outside it let them scale to zero."""
        on = in_warm_window(time.gmtime().tm_hour)
        done = {}
        for kind, n in WARM.items():
            want = n if on else 0
            FUNCTIONS[kind].update_autoscaler(min_containers=want)
            done[kind] = want
        print(f"era-box: busy hours {'on' if on else 'off'} {done}")
        return done


# ── The endpoint ─────────────────────────────────────────────────────────────

def estimate_rate(lim: dict) -> float:
    """USD per second for a container of these limits."""
    gpu = GPU_USD_PER_S.get(lim.get("gpu") or "", 0.000306 if lim.get("gpu") else 0.0)
    return lim["cpu"] * CPU_USD_PER_CORE_S + lim["memory"] / 1024 * MEM_USD_PER_GIB_S + gpu


def estimate_usd(kind: str, seconds: float) -> float:
    return seconds * estimate_rate(LIMITS[kind])


@app.function(image=web_image, secrets=[modal.Secret.from_name("era-box")], cpu=0.25, memory=256, env=RUNTIME_ENV, scaledown_window=60, timeout=120)
# Several requests at once on one container: a burst of prewarms (one per uploaded clip) no longer queues the job
# start behind them (it waited ~1.6 s). The handlers block in threads (run_in_threadpool), off the event loop.
@modal.concurrent(max_inputs=32)
@modal.asgi_app()
def api():
    from fastapi import FastAPI, Request
    from fastapi.responses import JSONResponse
    from starlette.responses import Response
    from starlette.concurrency import run_in_threadpool

    secret = os.environ.get("ERA_BOX_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("ERA_BOX_SECRET (Modal Secret era-box) must be at least 32 characters")
    web = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    def answer(status: int, body: dict) -> JSONResponse:
        return JSONResponse(body, status_code=status, headers={"Cache-Control": "no-store"})

    def settle(name: str) -> dict:
        """The job's state from its function call; records its cost once it's finished."""
        entry = jobs.get(name)
        if not entry:
            return {"name": name, "state": "unknown"}
        if entry.get("done"):
            return {"name": name, "state": "finished", "detail": entry.get("detail")}
        call = modal.FunctionCall.from_id(entry["call"])
        try:
            out = call.get(timeout=0)
        except TimeoutError:
            return {"name": name, "state": "running"}
        except Exception as e:  # cancelled, crashed or expired
            out = {"detail": type(e).__name__}
        seconds = float(out.get("seconds") or time.time() - entry["at"])
        jobs[name] = {**entry, "done": True, "detail": out.get("detail")}
        key = month()
        usage[key] = float(usage.get(key, 0.0)) + estimate_usd(entry["kind"], seconds) + float(out.get("extra_usd") or 0.0)
        return {"name": name, "state": "finished", "detail": out.get("detail")}

    def check(method: str, path: str, headers: dict, body: bytes) -> JSONResponse | None:
        """None when the request is signed, fresh and new; otherwise the 401 to send."""
        why, nonce = verify(secret, method, path, headers, body)
        if why is None and not nonces.put(nonce, time.time(), skip_if_exists=True):
            why = "replayed"
        if why:
            print(f"era-box: refused {method} {path}: {why}")
            return answer(401, {"error": "unauthorised"})
        return None

    async def guarded(request: Request, handler, *args):
        # Modal's Dict and FunctionCall calls block, so the work runs in a thread, off the event loop.
        body = await request.body()
        bad = await run_in_threadpool(check, request.method, request.url.path, dict(request.headers), body)
        return bad or await run_in_threadpool(handler, body, *args)

    def start(body: bytes):
        try:
            parsed = json.loads(body)
        except ValueError:
            return answer(400, {"error": "invalid JSON"})
        job, error = validate_job(parsed)
        if error:
            return answer(400, {"error": error})
        if jobs.get(job["name"]) and settle(job["name"])["state"] == "running":
            return answer(200, {"name": job["name"], "state": "running"})  # a retried request: already started
        spent = float(usage.get(month(), 0.0))
        if spent >= MONTHLY_BUDGET_USD:
            print(f"era-box: monthly budget reached ({spent:.2f} of {MONTHLY_BUDGET_USD:.2f} USD)")
            return answer(503, {"error": "Era Box's monthly budget is used up"})
        job["deadline"] = time.time() + job["timeoutSeconds"]
        call = FUNCTIONS[job["kind"]].spawn(job)
        jobs[job["name"]] = {"call": call.object_id, "kind": job["kind"], "at": time.time()}
        print(f"era-box: started {job['name']}")
        return answer(202, {"name": job["name"], "state": "running"})

    def stop(_body: bytes, name: str):
        entry = jobs.get(name)
        if entry and not entry.get("done"):
            try:
                modal.FunctionCall.from_id(entry["call"]).cancel(terminate_containers=True)
            except Exception:
                pass
            jobs[name] = {**entry, "done": True, "detail": "stopped"}
            key = month()
            usage[key] = float(usage.get(key, 0.0)) + estimate_usd(entry["kind"], time.time() - entry["at"])
            return {"name": name, "state": "finished", "detail": "stopped"}
        return settle(name)

    def spent(_body: bytes):
        key = month()
        return {"month": key, "usd": round(float(usage.get(key, 0.0)), 4), "budget_usd": MONTHLY_BUDGET_USD}

    def image(_body: bytes):
        return {"ok": True, "image": f"modal:{APP_NAME}", "id": os.environ.get("MODAL_IMAGE_ID", "")}

    def warm(body: bytes):
        """Starts a container ahead of the job, so the real job lands on a started one: {"kind": "transcribe"} (the
        default; sent when footage starts uploading) or {"kind": "render"} (sent while the plan is being written; with
        ERA_BOX_WARM_CHUNKS it starts that many chunk containers too). A no-op when containers are single-use or the
        budget is used up."""
        try:
            kind = (json.loads(body or b"{}") or {}).get("kind") or "transcribe"
        except (ValueError, AttributeError):
            kind = "transcribe"
        if kind not in FUNCTIONS:
            return answer(400, {"error": "kind must be render or transcribe"})
        reuse = TRANSCRIBE_REUSE_S if kind == "transcribe" else RENDER_REUSE_S
        if reuse <= 0 or float(usage.get(month(), 0.0)) >= MONTHLY_BUDGET_USD:
            return {"ok": True, "warm": False}
        # One prewarm per job type every WARM_EVERY_S (several uploads at once each ask; one started container is enough).
        if not nonces.put(f"warm:{kind}:{int(time.time() // WARM_EVERY_S)}", time.time(), skip_if_exists=True):
            return {"ok": True, "warm": False, "recent": True}
        FUNCTIONS[kind].spawn({"warm": True, "kind": kind})
        chunks = WARM_CHUNKS if kind == "render" and CHUNK_REUSE_S > 0 else 0
        for _ in range(chunks):
            render_chunk.spawn({"warm": True, "hold": 3})
        key = month()  # the idle time a prewarm may cost, counted against the budget up front
        usage[key] = float(usage.get(key, 0.0)) + reuse * estimate_rate(LIMITS[kind]) + chunks * (CHUNK_REUSE_S + 3) * estimate_rate(CHUNK_LIMITS)
        return {"ok": True, "warm": True, "kind": kind, "chunks": chunks}

    @web.get("/healthz")
    def healthz():
        return {"ok": True}

    # The signed routes are plain Starlette routes: their endpoint gets the Request directly, so nothing depends
    # on FastAPI reading type hints (which failed inside Modal's container and answered 422 to every request).
    async def respond(request, handler, *args):
        out = await guarded(request, handler, *args)
        return out if isinstance(out, Response) else answer(200, out)

    def plain(handler):
        async def endpoint(request):
            return await respond(request, handler)
        return endpoint

    def by_name(handler):
        async def endpoint(request):
            name = request.path_params.get("name", "")
            if not NAME_RE.fullmatch(name):
                return answer(404, {"error": "not found"})
            return await respond(request, handler, name)
        return endpoint

    web.add_route("/v1/image", plain(image), methods=["GET"])
    web.add_route("/v1/usage", plain(spent), methods=["GET"])
    web.add_route("/v1/warm", plain(warm), methods=["POST"])
    web.add_route("/v1/jobs", plain(start), methods=["POST"])
    web.add_route("/v1/jobs/{name}", by_name(lambda _body, name: settle(name)), methods=["GET"])
    web.add_route("/v1/jobs/{name}", by_name(stop), methods=["DELETE"])

    return web
