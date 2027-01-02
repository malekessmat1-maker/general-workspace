"""Era Box render benchmark (.github/workflows/era-box-renderbench.yml): `modal run box/bench/renderbench.py` from era-ai/.

Default (`--mode probe`): the live probe's edit (box/bench/probe-spec.json) over synthetic clips, drawn the old way and
the new way, three times each, on one Era Box render container (`probe` below). `--mode chunks`: the older comparison:

Times one synthetic 9:16 edit (the tests' 42 s, 20-cut plan fixture over a generated test-pattern video with a tone;
no customer media, nothing deployed) three ways, each from a cold container:
  before   the full job image (box/image/Dockerfile), one 8-core container drawing the whole video
  chunked  the slim render image (box/image/render.Dockerfile): an 8-core container prepares the edit and draws the
           first part while 4-core render_chunk-style containers draw the rest, then joins them (app.py's plan)
  warm     the chunked render again at once, on the containers the first one left started
Prints one RESULT line per run: seconds per stage, cold starts and the estimated cost.
"""

import io
import json
import os
import subprocess
import tarfile
import tempfile
import time
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
# era-ai/ when run from the repo. Inside a Modal container this file is /root/renderbench.py, which has no parents[1]:
# that IndexError(1) on import crashed every container, and Modal retried them until the workflow's timeout.
ERA_AI = HERE.parents[1] if len(HERE.parents) > 1 else HERE.parent
CPU_USD, MEM_USD = 0.0000131, 0.00000222
OWN, CHUNK = {"cpu": 8.0, "memory": 16384}, {"cpu": 8.0, "memory": 12288}
CHUNK_S, MAX_CHUNKS = float(os.environ.get("BENCH_CHUNK_S") or 1.0), 24


def rate(lim):
    return lim["cpu"] * CPU_USD + lim["memory"] / 1024 * MEM_USD


def chunk_plan(frames, fps, chunk_s=CHUNK_S, max_chunks=MAX_CHUNKS, own_weight=1.0):
    n = max(1, min(max_chunks, -(-frames // int(round(chunk_s * fps)))))
    weights = [own_weight] + [1.0] * (n - 1)
    total, out, start, acc = sum(weights), [], 0, 0.0
    for i, w in enumerate(weights):
        acc += w
        end = frames - 1 if i == n - 1 else max(start, round(frames * acc / total) - 1)
        out.append((start, end))
        start = end + 1
    return out


def _keep(rel, ctx):
    return any(rel == c.rstrip("/") or rel.startswith(c) or c.startswith(rel + "/") for c in ctx)


def ignore_for(ctx):
    def ignore(p):
        rel = (p.relative_to(ERA_AI) if p.is_absolute() else p).as_posix()
        return "node_modules" in rel or "/bundles/" in rel or not _keep(rel, ctx)
    return ignore


# Every file the Dockerfiles COPY (the same list as app.py's _R_CONTEXT): a file missing here fails the image build at
# its COPY step (launch-audio.mjs and launch-moves.mjs were, and failed runs 45035393875 and 45035645355).
RENDER_CTX = ("sandbox/render/package.json", "sandbox/render/setup.sh", "sandbox/render/render.mjs", "sandbox/render/launch-audio.mjs",
              "sandbox/render/launch-moves.mjs", "sandbox/render/src/",
              "box/image/render.sh", "box/image/render.Dockerfile")
FULL_CTX = RENDER_CTX + ("sandbox/transcribe/requirements.txt", "sandbox/transcribe/setup.sh", "sandbox/transcribe/transcribe.py",
                         "box/image/transcribe.sh", "box/image/Dockerfile")
slim = (modal.Image.from_dockerfile(ERA_AI / "box/image/render.Dockerfile", context_dir=ERA_AI, ignore=ignore_for(RENDER_CTX),
                                    build_args={"RUN_AS": "root"}, add_python="3.11")
        .add_local_file(HERE / "render-spec.json", "/bench/spec.json"))
full = (modal.Image.from_dockerfile(ERA_AI / "box/image/Dockerfile", context_dir=ERA_AI, ignore=ignore_for(FULL_CTX),
                                    build_args={"RUN_AS": "root"}, add_python="3.11")
        .add_local_file(HERE / "render-spec.json", "/bench/spec.json"))
app = modal.App("era-box-renderbench")
FF = "/opt/era-render/node_modules/ffmpeg-static/ffmpeg"


def portrait_spec(path="/tmp/spec.json"):
    spec = json.load(open("/bench/spec.json"))
    spec.update({"aspect": "9:16", "width": 1080, "height": 1920})
    json.dump(spec, open(path, "w"))
    return path, spec


def source():
    subprocess.run([FF, "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=30:duration=60",
                    "-f", "lavfi", "-i", "sine=frequency=440:duration=60", "-shortest", "-c:v", "libx264", "-preset", "ultrafast",
                    "-c:a", "aac", "/tmp/src.mp4"], check=True)


def node(args, work, cores):
    env = {**os.environ, "VCPUS": str(int(cores * 2)), "WORK_DIR": str(work), "BUNDLE_COPY": "1"}
    t = time.time()
    p = subprocess.run(["node", "/opt/era-render/render.mjs", *args], env=env, capture_output=True, text=True, cwd="/opt/era-render")
    if p.returncode != 0:
        raise RuntimeError(f"{args[0]} exit {p.returncode}: {(p.stdout + p.stderr)[-600:]}")
    return round(time.time() - t, 1), [l for l in (p.stdout + p.stderr).splitlines() if l.startswith("era-render:")]


# The full job image (render + transcription + Whisper models) is built only for `--mode chunks`, the one mode that
# uses it: `modal run` builds every function's image, and a rebuild of this one (a cache miss) fails or takes many
# minutes for nothing in the other modes. BENCH_MODE is set by the workflow; inside a container the function is
# always defined so Modal finds it.
FULL_IMAGE = not modal.is_local() or os.environ.get("BENCH_MODE") == "chunks"


def before(spawned_at: float) -> dict:
    start = time.time()
    source()
    path, spec = portrait_spec()
    secs, marks = node(["--local", path, "/tmp/src.mp4", "/tmp/out.mp4"], Path("/tmp/work"), OWN["cpu"])
    total = time.time() - start
    return {"run": "before", "cold_start_s": round(start - spawned_at, 1), "render_s": secs, "marks": marks, "frames": spec["durationInFrames"],
            "usd": round((total + (start - spawned_at)) * rate(OWN), 4)}


if FULL_IMAGE:
    before = app.function(image=full, cpu=OWN["cpu"], memory=OWN["memory"], timeout=1200, retries=0)(before)


@app.function(image=slim, cpu=CHUNK["cpu"], memory=CHUNK["memory"], timeout=600, scaledown_window=2, retries=0)
def chunk(task: dict) -> dict:
    entered = time.time()
    if task.get("warm"):
        return {}
    work = Path(tempfile.mkdtemp())
    with tarfile.open(fileobj=io.BytesIO(task["prep"])) as tar:
        tar.extractall(work)
    secs, marks = node(["--chunk", str(task["from"]), str(task["to"]), "chunk.mp4"], work, CHUNK["cpu"])
    return {"data": (work / "chunk.mp4").read_bytes(), "cold_start_s": round(entered - task["spawned_at"], 1), "draw_s": secs,
            "busy_s": round(time.time() - entered, 1), "marks": marks}


@app.function(image=slim, cpu=OWN["cpu"], memory=OWN["memory"], timeout=1200, scaledown_window=120, retries=0)
def chunked(spawned_at: float, label: str) -> dict:
    import threading

    start = time.time()
    work = Path(tempfile.mkdtemp())
    if not Path("/tmp/src.mp4").exists():
        source()
    path, spec = portrait_spec()
    t = {}
    t["prepare"], _ = node(["--local-prepare", path, "/tmp/src.mp4"], work, OWN["cpu"])
    plan = chunk_plan(spec["durationInFrames"], spec["fps"])
    t0 = time.time()
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:
        tar.add(work / "prep", arcname="prep")
    prep = buf.getvalue()
    calls = [chunk.spawn({"prep": prep, "from": a, "to": b, "spawned_at": time.time()}) for a, b in plan[1:]]
    t["spawn"] = round(time.time() - t0, 1)
    (work / "chunks").mkdir()
    own = {}
    th = threading.Thread(target=lambda: own.update(r=node(["--chunk", str(plan[0][0]), str(plan[0][1]), "chunks/chunk-000.mp4"], work, OWN["cpu"])))
    th.start()
    outs = []
    for i, c in enumerate(calls, start=1):
        o = c.get(timeout=600)
        (work / "chunks" / f"chunk-{i:03d}.mp4").write_bytes(o.pop("data"))
        outs.append(o)
    th.join()
    t["chunks"] = round(time.time() - t0, 1)
    t["assemble"], _ = node(["--assemble", str(len(plan)), str(work / "out.mp4")], work, OWN["cpu"])
    total = round(time.time() - start, 1)
    usd = (total + (start - spawned_at)) * rate(OWN) + sum(o["busy_s"] + o["cold_start_s"] for o in outs) * rate(CHUNK)
    return {"run": label, "cold_start_s": round(start - spawned_at, 1), "total_s": total, "steps": t, "parts": len(plan),
            "prep_mb": round(len(prep) / 1e6, 1), "own_draw_s": own["r"][0], "frames": spec["durationInFrames"],
            "chunk_cold_starts_s": [o["cold_start_s"] for o in outs], "chunk_draw_s": [o["draw_s"] for o in outs],
            "usd": round(usd, 4), "usd_idle_after": round(120 * rate(OWN) + len(outs) * 2 * rate(CHUNK), 4)}


PROBE_FILE = HERE / "probe-spec.json"
probe_image = slim.add_local_file(PROBE_FILE, "/bench/probe-spec.json") if PROBE_FILE.exists() else slim


@app.function(image=probe_image, cpu=OWN["cpu"], memory=OWN["memory"], timeout=1200, retries=0)
def configs(variants: list, runs: int = 2, cpus: float = OWN["cpu"]) -> dict:
    """The live probe's edit (as `probe`) drawn the new way under each variant: a label and the renderer's environment
    (e.g. ERA_WHOLE_DRAWN, ERA_CHROMES, ERA_GL, ERA_CUT_PRESET), `runs` times each, round-robin, on one container."""
    for k in range(5):
        subprocess.run([FF, "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30:duration=4.5",
                        "-f", "lavfi", "-i", f"sine=frequency={300 + 80 * k}:duration=4.5", "-shortest", "-c:v", "libx264",
                        "-preset", "ultrafast", "-c:a", "aac", f"/tmp/clip-{k}.mp4"], check=True, timeout=120)
    clips = ",".join(f"/tmp/clip-{k}.mp4" for k in range(5))
    out = {v["label"]: [] for v in variants}
    for r in range(runs):
        for v in variants:
            env = {**os.environ, "VCPUS": str(int(cpus * 2)), "WORK_DIR": f"/tmp/w-{r}", "BUNDLE_COPY": "1", "ERA_LOCAL": "1",
                   **{k: str(x) for k, x in v.get("env", {}).items()}}
            t = time.time()
            p = subprocess.run(["node", "/opt/era-render/render.mjs", "--local", "/bench/probe-spec.json", clips, f"/tmp/out-{r}.mp4"],
                               env=env, capture_output=True, text=True, cwd="/opt/era-render", timeout=600, check=False)
            if p.returncode != 0:
                raise RuntimeError(f"{v['label']} exit {p.returncode}: {(p.stdout + p.stderr)[-600:]}")
            marks = [l.replace("era-render: ", "") for l in (p.stdout + p.stderr).splitlines() if l.startswith("era-render:")]
            out[v["label"]].append({"s": round(time.time() - t, 1), "marks": marks})
    return out


DIAG_JS = r"""
import { openBrowser, renderFrames, selectComposition } from "@remotion/renderer";
import { readFileSync, readdirSync, rmSync } from "node:fs";
const spec = JSON.parse(readFileSync("/bench/probe-spec.json", "utf8"));
const root = "/opt/era-render/bundles";
const serveUrl = `${root}/${readdirSync(root)[0]}`;
const chromiumOptions = process.env.ERA_GL ? { gl: process.env.ERA_GL } : {};
async function part(g, n, tabs) {
  const browser = await openBrowser("chrome", { chromiumOptions, logLevel: "error" });
  const frames = Array.from({ length: n }, (_, i) => (240 + g * n + i) % spec.durationInFrames);
  const inputProps = { spec, videoFile: null, frames };
  const comp = await selectComposition({ serveUrl, id: "EraOverlay", inputProps, logLevel: "error", chromiumOptions, puppeteerInstance: browser });
  const out = `/tmp/diag-${process.pid}-${g}`;
  rmSync(out, { recursive: true, force: true });
  const t = Date.now();
  await renderFrames({ composition: { ...comp, props: inputProps }, serveUrl, inputProps, outputDir: out, imageFormat: "png", frameRange: [0, n - 1],
    concurrency: tabs, logLevel: "error", chromiumOptions, puppeteerInstance: browser, onStart: () => {}, onFrameUpdate: () => {} });
  const s = (Date.now() - t) / 1000;
  await browser.close({ silent: true });
  return s;
}
const [chromes, n, tabs] = process.argv.slice(2).map(Number);
const t = Date.now();
const each = await Promise.all(Array.from({ length: chromes }, (_, g) => part(g, n, tabs)));
console.log(JSON.stringify({ chromes, frames_each: n, tabs, wall: (Date.now() - t) / 1000, draw_each: each }));
"""


@app.function(image=probe_image, cpu=OWN["cpu"], memory=OWN["memory"], timeout=1200, retries=0)
def diag() -> dict:
    """Where Chrome's overlay time goes on an Era Box render container: the container's CPU limits and shared memory,
    then frames drawn by 1 Chrome alone vs several at once (scaling)."""
    sh = lambda c: subprocess.run(["bash", "-c", c], capture_output=True, text=True, timeout=60, check=False).stdout.strip()
    out = {"nproc": sh("nproc"), "cpu_max": sh("cat /sys/fs/cgroup/cpu.max 2>/dev/null"), "shm": sh("df -h /dev/shm | tail -1"),
           "cpu_model": sh("grep -m1 'model name' /proc/cpuinfo"), "runs": []}
    Path("/opt/era-render/diag.mjs").write_text(DIAG_JS)
    for args in (("1", "40", "1"), ("1", "40", "1"), ("1", "40", "2"), ("4", "40", "1"), ("8", "40", "1"), ("8", "40", "2"), ("16", "20", "1")):
        p = subprocess.run(["node", "/opt/era-render/diag.mjs", *args], capture_output=True, text=True, cwd="/opt/era-render", timeout=600, check=False)
        out["runs"].append((p.stdout.strip().splitlines() or [p.stderr[-300:]])[-1])
    # The same frames from several Node processes at once (each its own Remotion server and CDP connections): if this is
    # much faster than one process driving as many Chromes, one Node process is the bottleneck.
    for procs, chromes in ((2, 4), (4, 2), (8, 1)):
        t = time.time()
        ps = [subprocess.Popen(["node", "/opt/era-render/diag.mjs", str(chromes), "40", "1"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               text=True, cwd="/opt/era-render") for _ in range(procs)]
        outs = [x.communicate(timeout=600)[0].strip().splitlines()[-1:] for x in ps]
        out["runs"].append(f"{procs} procs x {chromes} chromes x 40 frames: wall {time.time() - t:.1f}s {outs}")
    return out


@app.function(image=probe_image, cpu=OWN["cpu"], memory=OWN["memory"], timeout=1200, retries=0)
def probe(runs: int = 3) -> dict:
    """The live probe's edit (its render spec, box/bench/probe-spec.json: 5 clips, captions, 2 text pops, 9:16, 17.4 s)
    over five synthetic clips, drawn on one Era Box render container: the old way (Chrome passes the footage
    through, ERA_OVERLAY=0) and the new (overlay only, each look once), `runs` times each, alternating."""
    for k in range(5):
        subprocess.run([FF, "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"testsrc2=size=1280x720:rate=30:duration=4.5",
                        "-f", "lavfi", "-i", f"sine=frequency={300 + 80 * k}:duration=4.5", "-shortest", "-c:v", "libx264",
                        "-preset", "ultrafast", "-c:a", "aac", f"/tmp/clip-{k}.mp4"], check=True, timeout=120)
    clips = ",".join(f"/tmp/clip-{k}.mp4" for k in range(5))
    out = {"before": [], "after": []}
    for r in range(runs):
        for label, overlay in (("before", "0"), ("after", "1")):
            env = {**os.environ, "VCPUS": str(int(OWN["cpu"] * 2)), "WORK_DIR": f"/tmp/w-{label}-{r}", "BUNDLE_COPY": "1", "ERA_OVERLAY": overlay,
                   "ERA_LOCAL": "1"}
            t = time.time()
            p = subprocess.run(["node", "/opt/era-render/render.mjs", "--local", "/bench/probe-spec.json", clips, f"/tmp/{label}-{r}.mp4"],
                               env=env, capture_output=True, text=True, cwd="/opt/era-render", timeout=600)
            if p.returncode != 0:
                raise RuntimeError(f"{label} exit {p.returncode}: {(p.stdout + p.stderr)[-600:]}")
            marks = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith("era-render:")]
            out[label].append({"s": round(time.time() - t, 1), "marks": marks})
    return out


# ── Live probe: the deployed Era Box `render` function, end to end ─────────────────────────────────────────────
# Era's side is played by `fake_era` (an ephemeral web endpoint of this run): it serves five synthetic phone-like clips
# (1080x1920, ~8 Mb/s) as the job's MEDIA_URL and takes the upload, progress and callback, timing them. Each render is
# started the way Era Box's /v1/start starts one (render.spawn), after a prewarm like Era's (/v1/warm).
live_state = modal.Dict.from_name("era-box-liveprobe", create_if_missing=True)
web_image = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]==0.115.12")


@app.function(image=web_image, cpu=4.0, memory=4096, timeout=1800)
@modal.concurrent(max_inputs=64)
@modal.asgi_app()
def fake_era():
    import asyncio

    from fastapi import BackgroundTasks, FastAPI, Request, Response

    web = FastAPI()

    clips: dict = {}

    # Sync handlers run in a thread pool (a Dict read would block the event loop); clips are read from the Dict once.
    @web.get("/media/{name}")
    def media(name: str, clip: int = 0):
        if clip not in clips:
            clips[clip] = live_state[f"clip-{clip}"]
        return Response(clips[clip], media_type="video/mp4")

    @web.put("/upload/{name}")
    async def upload(name: str, request: Request, background: BackgroundTasks):
        # Answered as soon as the body has arrived (as a storage PUT would); kept for the sample after answering.
        data = await request.body()
        at = time.time()
        await asyncio.to_thread(live_state.put, f"up-{name}", {"at": at, "bytes": len(data)})
        background.add_task(live_state.put, f"video-{name}", data)
        return {}

    @web.post("/progress/{name}")
    async def prog(name: str, request: Request):
        at = time.time()
        try:
            value = (await request.json()).get("progress")
        except Exception:
            value = None

        def note() -> None:
            if f"pr-{name}" not in live_state:
                live_state[f"pr-{name}"] = at
            live_state[f"prl-{name}"] = [*live_state.get(f"prl-{name}", []), [round(at, 2), value]]

        await asyncio.to_thread(note)
        return {}

    @web.post("/callback/{name}")
    async def callback(name: str, request: Request):
        at = time.time()
        body = await request.json()
        await asyncio.to_thread(live_state.put, f"cb-{name}", {"at": at, "body": body})
        return {}

    return web


LIVE_FOOTAGE = ("https://images-assets.nasa.gov/video/iss061m2627771232_Live_Interviews_Jeanette_Epps_191004/"
                "iss061m2627771232_Live_Interviews_Jeanette_Epps_191004~large.mp4")


def liveprobe(runs: int = 3) -> dict:
    import base64

    # Real footage (a public-domain NASA interview, 1080p), five 4.5 s takes encoded like a phone's (H.264 ~10 Mb/s),
    # so the cut, the encode and the upload (~7 MB) are a real edit's, not a test pattern's.
    import urllib.request

    src = Path("/tmp/live-src.mp4")
    if not src.exists():
        urllib.request.urlretrieve(LIVE_FOOTAGE, src)
    for k in range(5):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", str(40 + 23 * k), "-i", str(src), "-t", "4.5", "-c:v", "libx264", "-preset", "veryfast",
                        "-b:v", "10M", "-c:a", "aac", f"/tmp/live-{k}.mp4"], check=True, timeout=300)
        live_state[f"clip-{k}"] = Path(f"/tmp/live-{k}.mp4").read_bytes()
    base = fake_era.get_web_url().rstrip("/")
    import urllib.request

    with urllib.request.urlopen(f"{base}/media/warm?clip=0", timeout=120) as res:  # its container started before timing
        res.read()
    render_fn = modal.Function.from_name("era-box", "render")
    spec = base64.b64encode(PROBE_FILE.read_bytes()).decode()
    render_fn.spawn({"warm": True, "kind": "render", "hold": 0})  # Era prewarms while the plan is written
    time.sleep(10)
    out = []
    # Run -1 warms the containers after a deploy (a fresh image's first start is far slower than a live render's,
    # which Era prewarms while the plan is written); it is reported but not one of the timed runs.
    for r in range(-1, runs):
        name = f"render-liveprobe-{int(time.time())}-{r + 1}"
        env = {"MEDIA_URL": f"{base}/media/{name}", "CALLBACK_URL": f"{base}/callback/{name}", "PROGRESS_URL": f"{base}/progress/{name}",
               "JOB_TOKEN": "liveprobe", "UPLOAD_URL": f"{base}/upload/{name}", "UPLOAD_KEY": f"liveprobe/{name}.mp4"}
        job = {"name": name, "kind": "render", "env": env, "files": [{"path": "spec.json", "data": spec}], "timeoutSeconds": 900,
               "deadline": time.time() + 900}
        t0 = time.time()
        call = render_fn.spawn(job)
        while f"cb-{name}" not in live_state and time.time() - t0 < 300:
            time.sleep(0.2)
        cb = live_state.get(f"cb-{name}")
        up = live_state.get(f"up-{name}")
        first = live_state.get(f"pr-{name}")
        try:
            detail = call.get(timeout=60)
        except Exception as e:
            detail = f"{type(e).__name__}: {str(e)[:200]}"
        row = {"run": r, "to_callback_s": round(cb["at"] - t0, 1) if cb else None, "to_upload_s": round(up["at"] - t0, 1) if up else None,
               "to_first_progress_s": round(first - t0, 1) if first else None, "bytes": up and up["bytes"], "ok": cb and cb["body"].get("ok"),
               "box": detail,
               "progress": [[round(t - t0, 1), v] for t, v in live_state.get(f"prl-{name}", [])]}
        print("RUN", json.dumps(row), flush=True)
        out.append(row)
        if up:
            for _ in range(100):  # stored after the upload was answered
                if f"video-{name}" in live_state:
                    Path("live-sample.mp4").write_bytes(live_state[f"video-{name}"])
                    break
                time.sleep(0.1)
        time.sleep(3)
    timed = sorted(x["to_callback_s"] for x in out if x["run"] >= 0 and x["to_callback_s"] is not None)
    return {"median_to_callback_s": timed[len(timed) // 2] if timed else None, "runs": out}


@app.local_entrypoint()
def main(mode: str = "probe"):
    # Fail fast: the first error ends the run (printed whole) instead of anything waiting out the workflow's timeout.
    import sys
    import traceback

    if mode == "live":
        print("RESULT", json.dumps(liveprobe(int(os.environ.get("BENCH_RUNS") or 3))), flush=True)
        return
    if mode == "diag":
        cpus = float(os.environ.get("BENCH_CPUS") or OWN["cpu"])
        fn = diag if cpus == OWN["cpu"] else diag.with_options(cpu=cpus, memory=int(OWN["memory"] * cpus / OWN["cpu"]))
        print("RESULT", json.dumps({"cpus": cpus, **fn.remote()}), flush=True)
        return
    if mode == "configs":
        # BENCH_CONFIGS: a JSON list of {"label": ..., "env": {...}} (the workflow's `configs` input).
        try:
            # BENCH_CPUS: the render container's cores (Era Box's ERA_BOX_RENDER_CPUS; default 8).
            cpus = float(os.environ.get("BENCH_CPUS") or OWN["cpu"])
            fn = configs if cpus == OWN["cpu"] else configs.with_options(cpu=cpus, memory=int(OWN["memory"] * cpus / OWN["cpu"]))
            print("RESULT", json.dumps({"cpus": cpus, **fn.remote(json.loads(os.environ["BENCH_CONFIGS"]), cpus=cpus)}), flush=True)
        except Exception:
            traceback.print_exc()
            sys.exit(1)
        return
    if mode == "probe":
        try:
            print("RESULT", json.dumps(probe.remote()), flush=True)
        except Exception:
            traceback.print_exc()
            sys.exit(1)
        return
    b = before.spawn(time.time())
    try:
        first = chunked.remote(time.time(), "chunked (cold)")
        print("RESULT", json.dumps(first), flush=True)
        print("RESULT", json.dumps(chunked.remote(time.time(), "chunked (warm)")), flush=True)
        print("RESULT", json.dumps(b.get(timeout=1200)), flush=True)
    except Exception:
        traceback.print_exc()
        try:
            b.cancel()
        except Exception:
            pass
        sys.exit(1)
