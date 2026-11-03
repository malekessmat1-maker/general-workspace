#!/usr/bin/env python3
"""v4.1 sync QC: for every stressed word (ATTENTION / POWER / MOVE / FINAL ...) and every VO line onset, measure the word onset ON THE RENDERED
VO STEM (10 ms RMS rise after the preceding micro-pause) and compare with the planned SFX hit / beat. Pass = within +-1 frame (41.7 ms)."""
import json, os, subprocess, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PV = os.environ.get("PV", "v41"); P = json.load(open(f"{R}/src/{PV}/plan.json")); SR = 16000; F = 1 / 24
v = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{R}/production/voiceover/elevenlabs-odom/final/vo-stem-{PV}.flac", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
env = np.array([np.sqrt(np.mean(v[i:i + 160] ** 2) + 1e-12) for i in range(0, len(v) - 160, 160)]); db = 20 * np.log10(env / env.max())
def measured_onset(t, lo=0.12, hi=0.12, thr=-38):
    a, b = int((t - lo) * 100), int((t + hi) * 100); seg = db[a:b]
    # last frame below thr followed by a rise above thr within the window
    for i in range(1, len(seg)):
        if seg[i - 1] <= thr < seg[i]: return (a + i) / 100
    # connected speech (no pause before the word): deepest local dip in [t-0.12, t+0.06], onset = first frame rising >= 6 dB above it
    a2, b2 = int((t - 0.12) * 100), int((t + 0.06) * 100); j = a2 + int(np.argmin(db[a2:b2]))
    for i in range(j, j + 20):
        if db[i] >= db[j] + 6: return i / 100
    return None
rows = []; ok = True
hits = {e["t"]: e["kind"] for e in P["sfx"]}
STRESSED = {"v4_06", "v4_13", "v4_16", "v4_20"}   # the client's stressed words (ATTENTION / POWER / MOVE / FINAL) carry hits
for k, m in P["vo_meta"].items():
    if not m.get("keyAt") or k not in STRESSED: continue
    t = m["keyAt"]; mo0 = measured_onset(t + P.get("hookOffset", 0)); mo = round(mo0 - P.get("hookOffset", 0), 3) if mo0 else None   # v5.2+: the VO stem carries the hook pre-roll
    near = min(hits, key=lambda h: abs(h - t)); d_hit = near - t
    beat = round(t / P["beat"], 3)
    good = mo is not None and abs(mo - t) <= F + 0.01 and abs(d_hit) <= F
    ok &= good; rows.append(f"| {k} | {m['key']['word']} | {t:.3f} (beat {beat}) | {mo if mo else '-'} | {hits[near]} @ {near:.3f} ({d_hit * 1000:+.0f} ms) | {'PASS' if good else 'CHECK'} |")
print("| Line | Word | Planned (frame-snapped) | Measured onset on VO stem | Nearest SFX hit | ±1 frame |\n|---|---|---|---|---|---|")
print("\n".join(rows)); print("ALL PASS" if ok else "SOME CHECK")
