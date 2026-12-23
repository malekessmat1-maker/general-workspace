"""
Transcribes one job's footage inside a Vercel Sandbox. Nothing leaves the sandbox except the
result, which goes back to Era's callback for this job; no transcription API is used.

  1. download the footage from Era (MEDIA_URL, authorised with this job's one-time token)
  2. extract the audio with ffmpeg: mono, 16 kHz, 16-bit PCM WAV
  3. faster-whisper "small" with automatic language detection and word timestamps;
     when the language is Arabic, transcribe again with "medium"
  4. 12 preview stills, evenly spaced (JPEG, 320 px wide), for the storyboard the customer approves
  5. POST {"ok": true, "transcript": {...}, "thumbnails": [...]} (or {"ok": false, "error": "..."}) to CALLBACK_URL

Several main clips of one shoot (Era's media route answers X-Era-Clips: N): every clip is downloaded
(MEDIA_URL?clip=<n>), its audio padded to the clip's own length (silence for a clip without sound), and the
clips are joined end to end in order into one timeline, transcribed once. The result says where each clip
sits on it ("clips": [{"start", "end", "name"}]); stills and scene cuts are on the same timeline. The limit
(MAX_SECONDS) is for all the clips together.

Model server (Era Box): ``--serve SOCKET`` keeps the models loaded in one long-lived process per container (started
when the container is warmed, so a job never pays for loading the model and starting CUDA). A job sends it the path of
its 16 kHz WAV over the Unix socket ERA_ASR_SOCKET and gets the transcript back; if the server isn't there or fails,
the job loads the model itself as before. The server runs as its own user (it can't see a job's files, and a job can't
reach into it), parses only the WAV bytes it is sent (no media decoding) and keeps nothing from one job to the next.

Environment: MEDIA_URL, CALLBACK_URL, JOB_TOKEN, MODEL_DIR (default /opt/era-models),
MAX_SECONDS (default 1800), WHISPER_THREADS (default: every CPU; Era Box sets its CPU limit). Run with --local IN OUT to transcribe a file without any network
(--local IN1 IN2 … OUT joins several clips). REPORT_UNTIL_MS (Era Box on Docker only): until when to keep trying to report
while Era can't be reached (the footage's download waits a few minutes for it too); a transcript that never got through
exits 4.
"""

import base64
import errno
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

MODEL_DIR = os.environ.get("MODEL_DIR", "/opt/era-models")
MAX_SECONDS = int(os.environ.get("MAX_SECONDS", "1800"))
ARABIC_MODEL = "medium"
DEFAULT_MODEL = "small"


class JobError(Exception):
    """A failure to report to the customer in one sentence."""


def ffmpeg_exe() -> str:
    try:
        import imageio_ffmpeg  # static ffmpeg build installed with pip

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


MAX_CLIPS = 20
# Cloudflare refuses urllib's default "Python-urllib/x" User-Agent (error 1010), so every request names Era Box.
USER_AGENT = "EraBox/1.0 (+https://era.eraai.workers.dev)"


# When to stop trying to get the result to Era (seconds since 1970), where the box says so; 0 anywhere else.
REPORT_UNTIL = float(os.environ.get("REPORT_UNTIL_MS") or 0) / 1000
NOT_DELIVERED = 4  # the exit code for it (box/runner/jobs.mjs)


def download(url: str, token: str, dest: str) -> dict:
    """Downloads one video; returns the answer's headers (lower-case names). One try; with REPORT_UNTIL, tries for five
    minutes if Era can't be reached (it may still be starting, after the machine did)."""
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "User-Agent": USER_AGENT})
    until = attempt = 0
    while True:
        try:
            with urllib.request.urlopen(req, timeout=120) as res, open(dest, "wb") as out:
                headers = {k.lower(): v for k, v in res.headers.items()}
                while chunk := res.read(1 << 20):
                    out.write(chunk)
                if REPORT_UNTIL and out.tell() < int(headers.get("content-length") or 0):
                    raise ConnectionError("cut short")
            return headers
        except Exception as e:
            until = until or min(time.time() + 300, REPORT_UNTIL)
            code = getattr(e, "code", 500)
            if time.time() >= until or (code < 500 and code != 429) or getattr(e, "errno", None) == errno.ENOSPC:
                raise JobError(f"The footage couldn't be downloaded ({type(e).__name__}).") from e
            time.sleep(min(15, 2 ** attempt * 2))
            attempt += 1


def extract_audio(src: str, wav: str) -> float:
    cmd = [ffmpeg_exe(), "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", src,
           "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav]
    run = subprocess.run(cmd, capture_output=True, text=True)
    if run.returncode != 0 or not os.path.exists(wav):
        detail = (run.stderr or "").strip().splitlines()[-1:] or ["unknown error"]
        if "does not contain any stream" in run.stderr or "Output file is empty" in run.stderr or "matches no streams" in run.stderr:
            raise JobError("The footage has no audio track to transcribe.")
        raise JobError(f"The audio couldn't be read from the footage: {detail[0][:160]}")
    seconds = max(0, os.path.getsize(wav) - 44) / 32000  # 16 kHz × 2 bytes, after the WAV header
    if seconds > MAX_SECONDS:
        raise JobError(f"The footage is {seconds / 60:.0f} minutes long; the limit is {MAX_SECONDS // 60} minutes.")
    return seconds


THUMBNAILS = 12


def thumbnails(src, seconds: float, count: int = THUMBNAILS) -> list:
    """Evenly spaced stills for the storyboard preview. Best effort: a still that fails is left out.
    `src` is a file, or a function from a time on the (joined) timeline to (file, time in that file)."""
    if seconds <= 0:
        return []
    locate = src if callable(src) else (lambda t: (src, t))
    out = []
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(count):
            t = round(seconds * (i + 0.5) / count, 2)
            jpg = os.path.join(tmp, f"{i}.jpg")
            file, local = locate(t)
            cmd = [ffmpeg_exe(), "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{local:.2f}", "-i", file,
                   "-frames:v", "1", "-vf", "scale=320:-2", "-q:v", "6", jpg]
            if subprocess.run(cmd, capture_output=True).returncode == 0 and os.path.exists(jpg) and 0 < os.path.getsize(jpg) < 150_000:
                with open(jpg, "rb") as f:
                    out.append({"t": t, "jpeg": base64.b64encode(f.read()).decode()})
    return out


def gpu_available() -> bool:
    if os.environ.get("ERA_TRANSCRIBE_DEVICE", "auto") == "cpu":
        return False
    try:
        import ctranslate2

        return ctranslate2.get_cuda_device_count() > 0
    except Exception:
        return False


def load(name: str):
    """On a GPU (Era Box's transcription container has one): float16, several times faster than real time. Anywhere
    else, or if CUDA can't load: CPU int8."""
    from faster_whisper import WhisperModel

    if gpu_available():
        try:
            model = WhisperModel(name, device="cuda", compute_type="float16", download_root=MODEL_DIR)
            import numpy as np

            # cuBLAS/cuDNN load on first use: prove the GPU path on a second of silence before trusting it
            list(model.transcribe(np.zeros(16000, dtype=np.float32), language="en", vad_filter=False)[0])
            return model
        except Exception as e:  # missing CUDA libraries: fall back rather than fail the job
            print(f"era-transcribe: GPU unavailable ({type(e).__name__}: {str(e)[:200]}); using the CPU", file=sys.stderr)
    return WhisperModel(name, device="cpu", compute_type="int8", download_root=MODEL_DIR, cpu_threads=int(os.environ.get("WHISPER_THREADS") or 0) or os.cpu_count() or 2)


def log(msg: str) -> None:
    print(f"era-transcribe: {msg}", file=sys.stderr, flush=True)


def read_wav(wav):
    """The ffmpeg output (a path, or the WAV's bytes) as float32 samples, so faster-whisper never decodes media itself."""
    import io
    import wave

    import numpy as np

    with wave.open(io.BytesIO(wav) if isinstance(wav, (bytes, bytearray)) else wav, "rb") as w:
        if w.getframerate() != 16000 or w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise JobError("The extracted audio wasn't 16 kHz mono.")
        pcm = w.readframes(w.getnframes())
    return np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0


def detect_scenes(video_path: str) -> list[dict]:
    """Detect visual scene boundaries using PySceneDetect (ContentDetector)."""
    try:
        from scenedetect import ContentDetector, detect

        scene_list = detect(video_path, ContentDetector(threshold=27.0, min_scene_len=15))
        return [
            {"start": round(start.get_seconds(), 2), "end": round(end.get_seconds(), 2)}
            for start, end in scene_list
            if end.get_seconds() > start.get_seconds()
        ][:2000]
    except Exception:
        return []


_MODELS: dict = {}


def model_for(name: str):
    """One loaded model per name for this process (the model server keeps them between jobs)."""
    if name not in _MODELS:
        _MODELS[name] = load(name)
    return _MODELS[name]


def decode(audio, model_for=model_for) -> dict:
    """Speech in 16 kHz float samples → {model, language, language_probability, segments}."""
    model_name = DEFAULT_MODEL
    model = model_for(model_name)
    opts = dict(word_timestamps=True, vad_filter=True, beam_size=5)
    segments, info = model.transcribe(audio, **opts)
    # The language is known before any segment is decoded, so Arabic switches model without wasted work.
    if info.language == "ar":
        model_name = ARABIC_MODEL
        model = model_for(model_name)
        segments, info = model.transcribe(audio, language="ar", **opts)
    out = []
    for i, s in enumerate(segments):
        words = [{"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word.strip(), "probability": round(w.probability, 3)}
                 for w in (s.words or []) if w.word.strip()]
        out.append({"id": i, "start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(), "words": words})
    return {"model": model_name, "language": info.language, "language_probability": round(info.language_probability, 3), "segments": out}


MAX_WAV_BYTES = (MAX_SECONDS + 5) * 32000 + 1024  # 16 kHz × 2 bytes for the longest job allowed
SERVER_WAIT_S = float(os.environ.get("ERA_ASR_WAIT_S", "25"))  # how long a job waits for a server that is still loading


def ask_server(wav: str) -> dict | None:
    """The model server's transcript of `wav`, or None when there is no server (or it failed): the job then loads the
    model itself."""
    import socket

    path = os.environ.get("ERA_ASR_SOCKET")
    if not path:
        return None
    until = time.time() + SERVER_WAIT_S
    while not os.path.exists(path):  # the server creates its socket once the model is loaded
        if time.time() > until:
            log("model server not ready; loading the model here")
            return None
        time.sleep(0.05)
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as c:
            c.settimeout(max(60.0, MAX_SECONDS / 2))
            c.connect(path)
            with open(wav, "rb") as f:
                data = f.read()
            c.sendall(json.dumps({"size": len(data)}).encode() + b"\n" + data)
            c.shutdown(socket.SHUT_WR)
            buf = b""
            while chunk := c.recv(1 << 20):
                buf += chunk
        reply = json.loads(buf or b"{}")
        if not reply.get("ok"):
            log(f"model server failed ({str(reply.get('error'))[:200]}); loading the model here")
            return None
        return reply["result"]
    except Exception as e:  # a dead or busy server never fails the job
        log(f"model server unavailable ({type(e).__name__}); loading the model here")
        return None


def serve(path: str) -> int:
    """The model server: loads the default model (and CUDA) up front, then answers one job at a time on `path`."""
    import socket

    t0 = time.time()
    model_for(DEFAULT_MODEL)
    log(f"model server: {DEFAULT_MODEL} loaded in {time.time() - t0:.1f} s")
    try:
        os.unlink(path)
    except FileNotFoundError:
        pass
    tmp = path + ".tmp"
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as srv:
        srv.bind(tmp)
        os.chmod(tmp, 0o666)  # the jobs run as another user; the socket's directory decides who may reach it
        srv.listen(4)
        os.rename(tmp, path)  # the socket appears only once the model is ready
        while True:
            conn, _ = srv.accept()
            with conn:
                try:
                    conn.settimeout(30)
                    buf = b""
                    while b"\n" not in buf and len(buf) < 4096:
                        chunk = conn.recv(4096)
                        if not chunk:
                            break
                        buf += chunk
                    head, _, data = buf.partition(b"\n")
                    size = int(json.loads(head or b"{}").get("size") or 0)
                    if not 44 < size <= MAX_WAV_BYTES:
                        raise JobError("bad WAV size")
                    while len(data) < size:
                        chunk = conn.recv(min(1 << 20, size - len(data)))
                        if not chunk:
                            raise JobError("short WAV")
                        data += chunk
                    t1 = time.time()
                    result = decode(read_wav(bytes(data[:size])))
                    del data
                    log(f"model server: {result['model']} decoded in {time.time() - t1:.1f} s")
                    body = {"ok": True, "result": result}
                except Exception as e:
                    body = {"ok": False, "error": f"{type(e).__name__}: {str(e)[:200]}"}
                try:
                    conn.settimeout(120)
                    conn.sendall(json.dumps(body).encode())
                except Exception:
                    pass


def transcribe(wav: str, seconds: float, scenes: list[dict] | None = None) -> dict:
    t0 = time.time()
    decoded = ask_server(wav)
    if decoded is None:
        decoded = decode(read_wav(wav))
    payload = {
        "version": 1,
        "engine": "faster-whisper",
        "model": decoded["model"],
        "language": decoded["language"],
        "language_probability": decoded["language_probability"],
        "duration": round(seconds, 2),
        "segments": decoded["segments"],
        "elapsed_seconds": round(time.time() - t0, 1),
    }
    if scenes:
        payload["scenes"] = scenes
    return payload


def probe_seconds(src: str) -> float | None:
    """The container's duration (ffmpeg's "Duration:" line), or None when it can't be read."""
    run = subprocess.run([ffmpeg_exe(), "-nostdin", "-hide_banner", "-i", src], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", run.stderr or "")
    if not m:
        return None
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def clip_audio(src: str, wav: str, seconds: float) -> bool:
    """One clip's audio at exactly its own length (padded with silence); silence when it has no sound. True if it had sound."""
    base = [ffmpeg_exe(), "-nostdin", "-hide_banner", "-loglevel", "error", "-y"]
    run = subprocess.run(base + ["-i", src, "-vn", "-ac", "1", "-ar", "16000", "-af", "apad", "-t", f"{seconds:.3f}", "-c:a", "pcm_s16le", wav],
                         capture_output=True, text=True)
    if run.returncode == 0 and os.path.exists(wav) and os.path.getsize(wav) > 44:
        return True
    silent = subprocess.run(base + ["-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-t", f"{seconds:.3f}", "-c:a", "pcm_s16le", wav],
                            capture_output=True, text=True)
    if silent.returncode != 0:
        raise JobError("One of the clips couldn't be read.")
    return False


def join_clips(files: list, wav: str) -> tuple:
    """Every clip's audio end to end in one 16 kHz WAV. Returns (total seconds, spans, locate) for the joined timeline."""
    import wave

    import numpy as np

    spans, chunks, offset, any_sound = [], [], 0.0, False
    with tempfile.TemporaryDirectory() as tmp:
        for k, (src, name) in enumerate(files):
            seconds = probe_seconds(src)
            if not seconds or seconds <= 0:
                raise JobError(f"Clip {k + 1} couldn't be read.")
            part = os.path.join(tmp, f"{k}.wav")
            any_sound = clip_audio(src, part, seconds) or any_sound
            samples = read_wav(part)
            n = int(round(seconds * 16000))
            samples = samples[:n] if len(samples) >= n else np.pad(samples, (0, n - len(samples)))
            chunks.append(samples)
            span = {"start": round(offset, 2), "end": round(offset + n / 16000, 2)}
            if name:
                span["name"] = name[:255]
            spans.append(span)
            offset += n / 16000
            if offset > MAX_SECONDS:
                raise JobError(f"The clips are over {MAX_SECONDS // 60} minutes long in total; the limit is {MAX_SECONDS // 60} minutes.")
    if not any_sound:
        raise JobError("The footage has no audio track to transcribe.")
    joined = (np.concatenate(chunks) * 32767).clip(-32768, 32767).astype(np.int16)
    with wave.open(wav, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(joined.tobytes())
    starts = [sp["start"] for sp in spans]

    def locate(t: float):
        k = max(i for i, s in enumerate(starts) if s <= t + 1e-6) if t >= 0 else 0
        return files[k][0], max(0.0, t - starts[k])

    return offset, spans, locate


def transcribe_clips(files: list, wav: str) -> tuple:
    """Several main clips: joined, transcribed once. Returns (transcript, stills)."""
    from concurrent.futures import ThreadPoolExecutor

    t0 = time.time()
    seconds, spans, locate = join_clips(files, wav)
    log(f"{len(files)} clips joined ({seconds:.0f} s of audio) in {time.time() - t0:.1f} s")
    # Scene detection (CPU, per clip, in parallel) runs while the speech is transcribed (GPU).
    with ThreadPoolExecutor(max_workers=min(4, len(files)) + 1) as pool:
        found = [pool.submit(detect_scenes, src) for src, _ in files]
        shots = pool.submit(thumbnails, locate, seconds)
        t1 = time.time()
        result = transcribe(wav, seconds)
        log(f"speech transcribed in {time.time() - t1:.1f} s ({result.get('model')})")
        scenes = []
        for f, sp in zip(found, spans):
            for sc in f.result():
                scenes.append({"start": round(sc["start"] + sp["start"], 2), "end": round(min(sc["end"] + sp["start"], sp["end"]), 2)})
        stills = shots.result()
    if scenes:
        result["scenes"] = scenes[:2000]
    result["clips"] = spans
    log(f"done in {time.time() - t0:.1f} s")
    return result, stills


def post(url: str, token: str, body: dict) -> bool:
    """Posts the result to Era: four tries (about 30 seconds), or until REPORT_UNTIL. True once Era has answered."""
    data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": USER_AGENT})
    attempt = 0
    while True:
        # With REPORT_UNTIL a try ends soon after it: half a minute later the box stops the job.
        limit = max(5, min(300, REPORT_UNTIL + 10 - time.time())) if REPORT_UNTIL else 300
        try:
            with urllib.request.urlopen(req, timeout=limit) as res:
                if res.status < 500:
                    return True
        except urllib.error.HTTPError as e:
            if e.code < 500 and not (REPORT_UNTIL and e.code == 429):
                return True
        except Exception:
            pass
        pause = min(60, 2 ** attempt * 2)
        attempt += 1
        if REPORT_UNTIL:
            left = REPORT_UNTIL - time.time()
            if left <= 0:
                return False
            pause = min(pause, left)
        time.sleep(pause)
        if not REPORT_UNTIL and attempt >= 4:
            return False


def main() -> int:
    if len(sys.argv) == 3 and sys.argv[1] == "--serve":
        return serve(sys.argv[2])
    if len(sys.argv) >= 5 and sys.argv[1] == "--local":  # --local IN1 IN2 … OUT: several clips, joined
        with tempfile.TemporaryDirectory() as tmp:
            files = [(p, os.path.basename(p)) for p in sys.argv[2:-1]]
            result, _ = transcribe_clips(files, os.path.join(tmp, "audio.wav"))
        with open(sys.argv[-1], "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False)
        return 0
    if len(sys.argv) == 4 and sys.argv[1] == "--local":
        with tempfile.TemporaryDirectory() as tmp:
            wav = os.path.join(tmp, "audio.wav")
            seconds = extract_audio(sys.argv[2], wav)
            scenes = detect_scenes(sys.argv[2])
            result = transcribe(wav, seconds, scenes)
        with open(sys.argv[3], "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False)
        return 0

    media, callback, token = os.environ["MEDIA_URL"], os.environ["CALLBACK_URL"], os.environ["JOB_TOKEN"]
    try:
        with tempfile.TemporaryDirectory() as tmp:
            src, wav = os.path.join(tmp, "footage"), os.path.join(tmp, "audio.wav")
            headers = download(media, token, src)
            try:
                count = max(1, min(MAX_CLIPS, int(headers.get("x-era-clips") or 1)))
            except ValueError:
                count = 1
            if count > 1:
                from urllib.parse import unquote

                files = [(src, unquote(headers.get("x-era-clip-name") or ""))]
                sep = "&" if "?" in media else "?"
                from concurrent.futures import ThreadPoolExecutor

                t0 = time.time()
                paths = [os.path.join(tmp, f"footage-{k}") for k in range(1, count)]
                with ThreadPoolExecutor(max_workers=4) as pool:  # the other clips download in parallel
                    got = list(pool.map(lambda kp: download(f"{media}{sep}clip={kp[0]}", token, kp[1]), enumerate(paths, 1)))
                files += [(p, unquote(h.get("x-era-clip-name") or "")) for p, h in zip(paths, got)]
                log(f"{count} clips downloaded in {time.time() - t0:.1f} s")
                result, stills = transcribe_clips(files, wav)
            else:
                from concurrent.futures import ThreadPoolExecutor

                seconds = extract_audio(src, wav)
                with ThreadPoolExecutor(max_workers=2) as pool:  # scenes and stills (CPU) while the GPU transcribes
                    scenes_f, stills_f = pool.submit(detect_scenes, src), pool.submit(thumbnails, src, seconds)
                    result = transcribe(wav, seconds)
                    scenes, stills = scenes_f.result(), stills_f.result()
                if scenes:
                    result["scenes"] = scenes
                os.remove(src)
        sent = post(callback, token, {"ok": True, "transcript": result, "thumbnails": stills})
        return NOT_DELIVERED if REPORT_UNTIL and not sent else 0  # the box then reports that it never got through
    except JobError as e:
        post(callback, token, {"ok": False, "error": str(e)})
    except Exception as e:  # never leave the job waiting
        post(callback, token, {"ok": False, "error": f"Transcription failed ({type(e).__name__})."})
    return 1


if __name__ == "__main__":
    sys.exit(main())
