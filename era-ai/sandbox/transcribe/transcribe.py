"""
Transcribes one job's footage inside a Vercel Sandbox. Nothing leaves the sandbox except the
result, which goes back to Era's callback for this job; no transcription API is used.

  1. download the footage from Era (MEDIA_URL, authorised with this job's one-time token)
  2. extract the audio with ffmpeg: mono, 16 kHz, 16-bit PCM WAV
  3. faster-whisper "small" with automatic language detection and word timestamps;
     when the language is Arabic, transcribe again with "medium"
  4. 12 preview stills, evenly spaced (JPEG, 320 px wide), for the storyboard the customer approves
  5. POST {"ok": true, "transcript": {...}, "thumbnails": [...]} (or {"ok": false, "error": "..."}) to CALLBACK_URL

Environment: MEDIA_URL, CALLBACK_URL, JOB_TOKEN, MODEL_DIR (default /opt/era-models),
MAX_SECONDS (default 1800), WHISPER_THREADS (default: every CPU; Era Box sets its CPU limit). Run with --local IN OUT to transcribe a file without any network.
"""

import base64
import json
import os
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


def download(url: str, token: str, dest: str) -> None:
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=120) as res, open(dest, "wb") as out:
            while chunk := res.read(1 << 20):
                out.write(chunk)
    except Exception as e:
        raise JobError(f"The footage couldn't be downloaded ({type(e).__name__}).") from e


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


def thumbnails(src: str, seconds: float, count: int = THUMBNAILS) -> list:
    """Evenly spaced stills for the storyboard preview. Best effort: a still that fails is left out."""
    if seconds <= 0:
        return []
    out = []
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(count):
            t = round(seconds * (i + 0.5) / count, 2)
            jpg = os.path.join(tmp, f"{i}.jpg")
            cmd = [ffmpeg_exe(), "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(t), "-i", src,
                   "-frames:v", "1", "-vf", "scale=320:-2", "-q:v", "6", jpg]
            if subprocess.run(cmd, capture_output=True).returncode == 0 and os.path.exists(jpg) and 0 < os.path.getsize(jpg) < 150_000:
                with open(jpg, "rb") as f:
                    out.append({"t": t, "jpeg": base64.b64encode(f.read()).decode()})
    return out


def load(name: str):
    from faster_whisper import WhisperModel

    return WhisperModel(name, device="cpu", compute_type="int8", download_root=MODEL_DIR, cpu_threads=int(os.environ.get("WHISPER_THREADS") or 0) or os.cpu_count() or 2)


def read_wav(wav: str):
    """The ffmpeg output as float32 samples, so faster-whisper never decodes media itself."""
    import wave

    import numpy as np

    with wave.open(wav, "rb") as w:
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


def transcribe(wav: str, seconds: float, scenes: list[dict] | None = None) -> dict:
    t0 = time.time()
    audio = read_wav(wav)
    model_name = DEFAULT_MODEL
    model = load(model_name)
    opts = dict(word_timestamps=True, vad_filter=True, beam_size=5)
    segments, info = model.transcribe(audio, **opts)
    # The language is known before any segment is decoded, so Arabic switches model without wasted work.
    if info.language == "ar":
        model_name = ARABIC_MODEL
        model = load(model_name)
        segments, info = model.transcribe(audio, language="ar", **opts)
    out = []
    for i, s in enumerate(segments):
        words = [{"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word.strip(), "probability": round(w.probability, 3)}
                 for w in (s.words or []) if w.word.strip()]
        out.append({"id": i, "start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(), "words": words})
    payload = {
        "version": 1,
        "engine": "faster-whisper",
        "model": model_name,
        "language": info.language,
        "language_probability": round(info.language_probability, 3),
        "duration": round(seconds, 2),
        "segments": out,
        "elapsed_seconds": round(time.time() - t0, 1),
    }
    if scenes:
        payload["scenes"] = scenes
    return payload


def post(url: str, token: str, body: dict) -> None:
    data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=300) as res:
                if res.status < 500:
                    return
        except urllib.error.HTTPError as e:
            if e.code < 500:
                return
        except Exception:
            pass
        time.sleep(2 ** attempt * 2)


def main() -> int:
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
            download(media, token, src)
            seconds = extract_audio(src, wav)
            stills = thumbnails(src, seconds)
            scenes = detect_scenes(src)
            os.remove(src)
            result = transcribe(wav, seconds, scenes)
        post(callback, token, {"ok": True, "transcript": result, "thumbnails": stills})
        return 0
    except JobError as e:
        post(callback, token, {"ok": False, "error": str(e)})
    except Exception as e:  # never leave the job waiting
        post(callback, token, {"ok": False, "error": f"Transcription failed ({type(e).__name__})."})
    return 1


if __name__ == "__main__":
    sys.exit(main())
