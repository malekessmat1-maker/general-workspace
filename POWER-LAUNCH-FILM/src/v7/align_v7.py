#!/usr/bin/env python3
"""v7: align the Whisper word timings (take2-words.tsv) to the exact VO script text (SCRIPT-V7-REFERENCE-STYLE.md, "VO SCRIPT")
so every caption uses the script's spelling. Writes src/v7/words.json: [{i, w (script spelling, with punctuation), t0, t1}].
Known Whisper mis-hearings handled: "50" -> "Fifty", "Hermosi" -> "Hormozi", "everyone" -> "every one" (split in time), "Power" -> "POWER"."""
import os, re, json, difflib
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
md = open(os.path.join(ROOT, "production/scripts/SCRIPT-V7-REFERENCE-STYLE.md")).read()
body = md.split("## VO SCRIPT")[1].split("\n", 1)[1].split("---")[0]
body = "\n".join(l for l in body.splitlines() if l.strip() and not l.startswith("("))
script = body.split()
wh = [l.rstrip("\n").split("\t") for l in open(os.path.join(ROOT, "production/voiceover/elevenlabs-ezra-v7/take2-words.tsv")) if l.strip()]
wh = [(float(a), float(b), w) for a, b, w in wh]
norm = lambda s: re.sub(r"[^a-z0-9']", "", s.lower().replace("’", "'"))
FIX = {"50": "fifty", "hermosi": "hormozi", "power": "power"}
# expand whisper "everyone" into two tokens split in time, when the script has "every one"
W = []
for a, b, w in wh:
    n = norm(w)
    if n == "everyone":
        m = a + (b - a) * 0.5; W += [(a, m, "every"), (m, b, "one")]
    else: W.append((a, b, FIX.get(n, n)))
S = [norm(w) for w in script]
sm = difflib.SequenceMatcher(a=S, b=[x[2] for x in W], autojunk=False)
out = [None] * len(script)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == "equal" or (i2 - i1) == (j2 - j1):
        for k in range(i2 - i1): out[i1 + k] = W[j1 + k]
    else: raise SystemExit(f"unaligned span: script {script[i1:i2]} vs whisper {W[j1:j2]}")
words = []
for i, (w, x) in enumerate(zip(script, out)):
    w = "POWER." if norm(w) == "power" else w
    words.append({"i": i, "w": w, "t0": round(x[0], 3), "t1": round(x[1], 3)})
# Whisper collapses some word pairs onto (almost) the same start (e.g. "Casey"@38.58 / "Neistat"@38.60). For those, the first
# word's start is re-detected from the VO energy: the onset after the last 10 ms window below -40 dBFS, searching back <= 0.4 s.
import numpy as np, subprocess
pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(ROOT, "production/voiceover/elevenlabs-ezra-v7/POWER-VO-v7-ezra-MASTER.mp3"),
                                    "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout, np.float32)
db = lambda t: 20 * np.log10(np.sqrt(np.mean(pcm[int(t * 16000):int((t + 0.01) * 16000)] ** 2)) + 1e-9)
for k in range(len(words) - 1):
    if words[k + 1]["t0"] - words[k]["t0"] < 0.06:
        t = words[k]["t0"]; on = None
        for s_ in np.arange(t, t - 0.4, -0.01):
            if db(s_) < -40: on = round(s_ + 0.01, 3); break
        if on is not None and on < t:
            words[k]["whisper_t0"] = words[k]["t0"]; words[k]["t0"] = on; words[k]["src"] = "onset"
            print("onset fix:", words[k]["w"], words[k]["whisper_t0"], "->", on)
json.dump(words, open(os.path.join(ROOT, "src/v7/words.json"), "w"), indent=0)
print(len(words), "words aligned; mismatches fixed:", [(s, W_[2]) for s, W_ in zip(S, out) if s != W_[2]])
print(" ".join(f"{w['i']}:{w['w']}@{w['t0']}" for w in words))
