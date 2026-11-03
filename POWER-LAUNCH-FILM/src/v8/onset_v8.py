#!/usr/bin/env python3
"""v8.2: measure each word's SPOKEN ONSET from the VO waveform and store it as "onset" in src/v8/words.json.
Rule (client): a caption word may never appear before its spoken onset; use the later of the waveform onset and the
Whisper start (Whisper is often 50-150 ms early), never earlier than the Whisper start.
  - after silence (energy at the Whisper start < -38 dBFS): onset = first 5 ms hop whose 20 ms RMS exceeds -32 dBFS
  - inside continuous speech: find the energy valley in [t0-30 ms, t0+120 ms]; if it lies after t0, onset = first hop after
    the valley that rises 5 dB above it
  - onset = max(onset, t0), capped at t0 + 180 ms and at the next word's Whisper start."""
import os, json, subprocess, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WP = os.path.join(ROOT, "src/v8/words.json"); words = json.load(open(WP))
pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(ROOT, "production/voiceover/elevenlabs-ezra-v8/POWER-VO-v8-ezra-MASTER.mp3"),
                                    "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout, np.float32)
SR = 16000; hop = 80; win = 320
db = np.array([20 * np.log10(np.sqrt(np.mean(pcm[i:i + win] ** 2)) + 1e-9) for i in range(0, len(pcm) - win, hop)])
T = lambda k: k * hop / SR; K = lambda t: max(0, int(round(t * SR / hop)))
moved = []
for j, w in enumerate(words):
    t0 = w["t0"]; nxt = words[j + 1]["t0"] if j + 1 < len(words) else t0 + 0.5
    cap = min(t0 + 0.18, nxt - 0.01) if nxt > t0 + 0.02 else t0
    on = t0
    if db[K(t0)] < -38:
        k = K(t0)
        while k < len(db) and T(k) <= cap and db[k] < -32: k += 1
        on = T(k)
    else:
        a, b = K(t0 - 0.03), K(t0 + 0.12); v = a + int(np.argmin(db[a:b + 1]))
        if T(v) > t0:
            k = v
            while k < len(db) and T(k) <= cap and db[k] < db[v] + 5: k += 1
            on = T(k)
    on = round(min(max(on, t0), max(cap, t0)), 3)
    w["onset"] = on
    if on - t0 > 0.004: moved.append((w["w"], t0, on))
json.dump(words, open(WP, "w"), indent=0)
d = [m[2] - m[1] for m in moved]
print(f"{len(moved)}/{len(words)} words start later than Whisper; mean +{1000 * np.mean(d):.0f} ms, max +{1000 * max(d):.0f} ms")
print(" ".join(f"{m[0]}:{m[1]:.2f}->{m[2]:.2f}" for m in moved[:40]))
