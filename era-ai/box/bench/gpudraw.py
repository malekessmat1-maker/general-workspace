"""Era Box: does Chrome draw Era's frames faster on a GPU? `modal run box/bench/gpudraw.py` from era-ai/
(.github/workflows/era-box-gpudraw.yml). Read-only: deploys nothing, no customer media.

The tests' 42 s, 20-cut plan fixture (motion scenes over a generated test-pattern video) in 9:16: its first 300
frames are prepared once, then drawn (render.mjs --chunk, the overlay path) on an 8-core CPU container with Chrome's
default software backend, and on an L4 GPU container with each GPU backend Chrome offers. Prints one RESULT line per
container: seconds per backend, so the cost per frame can be compared. Fails fast: no retries, bounded waits.
"""

import json
import os
import subprocess
import sys
import time
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
ERA_AI = HERE.parents[1] if len(HERE.parents) > 1 else HERE.parent  # /root/gpudraw.py inside the container
CTX = ("sandbox/render/package.json", "sandbox/render/setup.sh", "sandbox/render/render.mjs", "sandbox/render/src/",
       "box/image/render.sh", "box/image/render.Dockerfile")


def _ignore(p):
    rel = (p.relative_to(ERA_AI) if p.is_absolute() else p).as_posix()
    keep = any(rel == c.rstrip("/") or rel.startswith(c) or c.startswith(rel + "/") for c in CTX)
    return "node_modules" in rel or "/bundles/" in rel or not keep


image = (modal.Image.from_dockerfile(ERA_AI / "box/image/render.Dockerfile", context_dir=ERA_AI, ignore=_ignore,
                                     build_args={"RUN_AS": "root"}, add_python="3.11")
         .apt_install("libegl1", "libgles2", "libvulkan1")
         .add_local_file(HERE / "render-spec.json", "/bench/spec.json"))
app = modal.App("era-box-gpudraw")
FF = "/opt/era-render/node_modules/ffmpeg-static/ffmpeg"
FRAMES = 300


def _draw(backends):
    spec = json.load(open("/bench/spec.json"))
    spec.update({"aspect": "9:16", "width": 1080, "height": 1920})
    json.dump(spec, open("/tmp/spec.json", "w"))
    subprocess.run([FF, "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=30:duration=60",
                    "-f", "lavfi", "-i", "sine=frequency=440:duration=60", "-shortest", "-c:v", "libx264", "-preset", "ultrafast",
                    "-c:a", "aac", "/tmp/src.mp4"], check=True, timeout=120)
    # The cores this container may use (os.cpu_count() is the host's; Remotion refuses more tabs than it sees).
    cores = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else 8
    base = {**os.environ, "WORK_DIR": "/tmp/work", "BUNDLE_COPY": "1", "VCPUS": str(cores)}
    p = subprocess.run(["node", "/opt/era-render/render.mjs", "--local-prepare", "/tmp/spec.json", "/tmp/src.mp4"], env=base,
                       capture_output=True, text=True, cwd="/opt/era-render", timeout=300)
    if p.returncode:
        raise RuntimeError(f"prepare: {(p.stdout + p.stderr)[-500:]}")
    out = {"cpus": cores}
    for name, gl, overlay in backends:
        env = {**base, "ERA_OVERLAY": overlay, **({"ERA_GL": gl} if gl else {})}
        t = time.time()
        p = subprocess.run(["node", "/opt/era-render/render.mjs", "--chunk", "0", str(FRAMES - 1), f"{name}.mp4"], env=env,
                           capture_output=True, text=True, cwd="/opt/era-render", timeout=600)
        log = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith("era-render:")]
        out[name] = {"s": round(time.time() - t, 1), "ok": p.returncode == 0, "log": log[-3:],
                     **({} if p.returncode == 0 else {"err": (p.stdout + p.stderr)[-300:]})}
    return out


@app.function(image=image, cpu=8.0, memory=16384, timeout=900, retries=0)
def cpu() -> dict:
    return _draw([("cpu_overlay", None, "1"), ("cpu_footage_in_chrome", None, "0")])


@app.function(image=image, gpu="L4", cpu=8.0, memory=16384, timeout=900, retries=0)
def gpu() -> dict:
    smi = subprocess.run(["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"], capture_output=True, text=True)
    res = _draw([("gpu_default", None, "1"), ("gpu_angle_egl", "angle-egl", "1"), ("gpu_egl", "egl", "1"), ("gpu_vulkan", "vulkan", "1")])
    return {"gpu": smi.stdout.strip(), **res}


@app.local_entrypoint()
def main():
    import traceback

    c = cpu.spawn()
    try:
        print("RESULT", json.dumps(gpu.remote()), flush=True)
        print("RESULT", json.dumps(c.get(timeout=900)), flush=True)
    except Exception:
        traceback.print_exc()
        sys.exit(1)
