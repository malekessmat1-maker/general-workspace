#!/usr/bin/env python3
"""v8: align Whisper word timings (elevenlabs-ezra-v8/take1-words.tsv) to the WRITTEN script (SCRIPT-V8, "VO SCRIPT") so captions
use the script's spelling: 1903 / 1925 / 2005 / 19 seconds / MrBeast / "Link in bio". Writes src/v8/words.json.
Unequal spans (Whisper "Mr." + "Beast" -> "MrBeast"; "Lincoln" -> "Link" + "in") are merged/split in time.
Near-identical starts (< 60 ms apart) are re-timed from the VO energy onset (same rule as v7)."""
import os, re, json, difflib, subprocess
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
V = os.path.join(ROOT, "production/voiceover/elevenlabs-ezra-v8")
md = open(os.path.join(ROOT, "production/scripts/SCRIPT-V8-HISTORY-OF-THE-CUT.md")).read()
body = md.split("## VO SCRIPT")[1].split("\n", 1)[1].split("## Footage")[0]
script = body.split()
OVR = {"nineteen": "19"}                                    # client: captions read "19 seconds"
script = [OVR.get(w.lower(), w) for w in script]
wh = [l.rstrip("\n").split("\t") for l in open(os.path.join(V, "take1-words.tsv")) if l.strip()]
W = [(float(a), float(b), w) for a, b, w in wh]
norm = lambda s: re.sub(r"[^a-z0-9']", "", s.lower().replace("’", "'"))
S = [norm(w) for w in script]; Wn = [norm(x[2]) for x in W]
out = [None] * len(script)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=S, b=Wn, autojunk=False).get_opcodes():
    if tag == "equal" or (i2 - i1) == (j2 - j1):
        for k in range(i2 - i1): out[i1 + k] = (W[j1 + k][0], W[j1 + k][1])
    elif (i2 - i1) >= 1 and (j2 - j1) >= 1:              # merge / split proportionally in time
        a, b = W[j1][0], W[j2 - 1][1]; n = i2 - i1
        for k in range(n): out[i1 + k] = (a + (b - a) * k / n, a + (b - a) * (k + 1) / n)
        print("remapped", script[i1:i2], "<-", [x[2] for x in W[j1:j2]])
    else: raise SystemExit(f"unaligned: {script[i1:i2]} vs {[x[2] for x in W[j1:j2]]}")
words = [{"i": i, "w": w, "t0": round(x[0], 3), "t1": round(x[1], 3)} for i, (w, x) in enumerate(zip(script, out))]
pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(V, "POWER-VO-v8-ezra-MASTER.mp3"), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout, np.float32)
db = lambda t: 20 * np.log10(np.sqrt(np.mean(pcm[int(t * 16000):int((t + 0.01) * 16000)] ** 2)) + 1e-9)
for k in range(len(words) - 1):
    if words[k + 1]["t0"] - words[k]["t0"] < 0.06:
        t = words[k]["t0"]
        for s_ in np.arange(t, t - 0.4, -0.01):
            if db(s_) < -40:
                on = round(s_ + 0.01, 3)
                if on < t: words[k]["whisper_t0"] = t; words[k]["t0"] = on; words[k]["src"] = "onset"; print("onset fix:", words[k]["w"], t, "->", on)
                break
json.dump(words, open(os.path.join(ROOT, "src/v8/words.json"), "w"), indent=0)
print(len(words), "words;", " ".join(f"{w['w']}@{w['t0']}" for w in words if any(c.isdigit() for c in w["w"]) or w["w"].startswith(("MrBeast", "Link", "in", "bio"))))
