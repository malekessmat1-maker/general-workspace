"""Era Box render benchmark (.github/workflows/era-box-renderbench.yml): `modal run box/bench/renderbench.py` from era-ai/.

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


RENDER_CTX = ("sandbox/render/package.json", "sandbox/render/setup.sh", "sandbox/render/render.mjs", "sandbox/render/src/",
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


@app.function(image=full, cpu=OWN["cpu"], memory=OWN["memory"], timeout=1200, retries=0)
def before(spawned_at: float) -> dict:
    start = time.time()
    source()
    path, spec = portrait_spec()
    secs, marks = node(["--local", path, "/tmp/src.mp4", "/tmp/out.mp4"], Path("/tmp/work"), OWN["cpu"])
    total = time.time() - start
    return {"run": "before", "cold_start_s": round(start - spawned_at, 1), "render_s": secs, "marks": marks, "frames": spec["durationInFrames"],
            "usd": round((total + (start - spawned_at)) * rate(OWN), 4)}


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


@app.local_entrypoint()
def main():
    # Fail fast: the first error ends the run (printed whole) instead of anything waiting out the workflow's timeout.
    import sys
    import traceback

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
