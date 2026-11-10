"""Word-level re-transcription of candidate regions (faster-whisper). usage: words.py MODEL out.json name:src:start:end ..."""
import sys, subprocess, json, numpy as np
sys.path.insert(0, "/dev/shm/py")
from faster_whisper import WhisperModel
SRC = {"ep": "/dev/shm/btb/ep1.mp4", "intro": "/dev/shm/btb/intro.mp4", "mix": "/dev/shm/btb/audio/mix.wav"}
m = WhisperModel(sys.argv[1], device="cpu", compute_type="int8", download_root="/dev/shm/hf", cpu_threads=4)
out = {}
for spec in sys.argv[3:]:
    name, src, a, b = spec.split(":"); a = float(a); b = float(b)
    pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-ss", str(a), "-t", str(b - a), "-i", SRC.get(src, src), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
    segs, _ = m.transcribe(pcm, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, beam_size=5)
    ws = [{"w": w.word.strip(), "s": round(a + w.start, 3), "e": round(a + w.end, 3), "p": round(w.probability, 2)} for s in segs for w in s.words]
    out[name] = ws
    print(name, " ".join(f"{w['w']}[{w['s']:.2f}-{w['e']:.2f}]" for w in ws), flush=True)
json.dump(out, open(sys.argv[2], "w"), indent=1)
