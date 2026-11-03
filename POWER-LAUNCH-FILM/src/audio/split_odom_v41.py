#!/usr/bin/env python3
"""v4.1: split the client's ElevenLabs take (Odom – Deep, Powerful, Dramatic; eleven v4; one continuous 61.4 s read of v4_01..v4_23)
into 23 lines, keep each line's breath and tail, process lightly, and write the per-line timing the cue sheet needs.

Boundaries: Whisper word timestamps give the order and rough position of each line; the exact cut points are the true inter-line
silences (ElevenLabs inserts near-digital-silence pauses: < -80 dBFS) found on a 10 ms RMS envelope. Stressed-word onsets (ATTENTION /
POWER / MOVE / FINAL) are measured on the same envelope (the energy rise after the preceding micro-pause).
Processing (per line, light, dynamics kept): adeclick, HPF 70 Hz, -1.5 dB @ 280 Hz, +1 dB @ 3.5 kHz, de-ess, 2:1 compression, level-match to
-19 LUFS (whispered lines 01/02/12/21 to -23 LUFS so they stay intimate), peak limit -2 dBFS. 48 kHz mono.
  python3 src/audio/split_odom_v41.py  -> production/voiceover/elevenlabs-odom/{lines,processed}/vo_v4_XX.*, odom-lines.json"""
import os, json, subprocess, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = os.path.join(ROOT, "production/voiceover/elevenlabs-odom"); SRC = os.path.join(D, "POWER-VO-odom-v4.mp3")
os.makedirs(D + "/lines", exist_ok=True); os.makedirs(D + "/processed", exist_ok=True)
SR = 48000
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", SRC, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
hop = SR // 100; env = np.array([np.sqrt(np.mean(x[i:i + 2 * hop] ** 2) + 1e-12) for i in range(0, len(x) - 2 * hop, hop)]); db = 20 * np.log10(env / env.max())
# speech spans (measured, see header): line i = [START[i], END[i]] in seconds of the source take
START = [0.16, 2.96, 5.38, 9.60, 12.18, 14.31, 17.41, 20.20, 23.15, 24.84, 27.14, 29.34, 31.55, 33.59, 35.11, 39.21, 41.14, 46.26, 47.93, 49.96, 53.63, 57.07, 59.61]
END = [2.33, 4.82, 8.23, 11.70, 14.04, 16.90, 19.82, 22.74, 24.49, 26.78, 28.90, 31.14, 33.30, 34.82, 39.01, 40.93, 45.98, 47.75, 49.73, 52.69, 56.71, 59.35, 61.26]
# refine each START to the first 10 ms frame above -40 dB inside [START-0.15, START+0.25] (true speech onset)
def onset(t, lo=-0.15, hi=0.25, thr=-40):
    a, b = int((t + lo) * 100), int((t + hi) * 100)
    for i in range(max(0, a), b):
        if db[i] > thr: return i / 100
    return t
START = [onset(t) for t in START]
KEY = {"v4_06": ("ATTENTION", 16.02), "v4_13": ("POWER", 32.75), "v4_16": ("MOVE", 40.43), "v4_20": ("FINAL", 51.80), "v4_07": ("Attention", 17.41), "v4_22": ("attention", 57.90)}
WHISPER = {"v4_01", "v4_02", "v4_12", "v4_21"}; INHALE = {"v4_04": 0.6, "v4_21": 0.6}
# word onsets inside line 04 for the on-screen question pops (Whisper word starts, cross-checked on the envelope)
Q04 = [("WHAT", 9.60), ("DO", 9.76), ("THEY", 9.90), ("ALL", 10.06), ("HAVE", 10.84), ("IN", 10.98), ("COMMON?", 11.12)]
LINES = [k for k, _ in json.load(open(os.path.join(ROOT, "src/audio/vo_lines_v4.json")))]
out = {}
for i, lid in enumerate(LINES):
    pre = INHALE.get(lid, 0.25); s0 = max(0.0, START[i] - pre); s1 = min(len(x) / SR, END[i] + 0.14)
    if i + 1 < len(START): s1 = min(s1, START[i + 1] - 0.05)
    if i > 0: s0 = max(s0, END[i - 1] + 0.03)
    raw = os.path.join(D, "lines", f"vo_{lid}.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{s0:.3f}", "-t", f"{s1 - s0:.3f}", "-i", SRC, "-ac", "1", "-ar", str(SR), "-af", "afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse", raw], check=True)
    tgt = -23 if lid in WHISPER else -19
    chain = (f"adeclick,highpass=f=70,equalizer=f=280:t=q:w=1.0:g=-1.5,equalizer=f=3500:t=q:w=1.0:g=1.0,deesser=i=0.2:m=0.5:f=0.55,"
             f"acompressor=threshold=-20dB:ratio=2:attack=8:release=150:makeup=1,loudnorm=I={tgt}:TP=-2:LRA=11:linear=true,alimiter=limit=0.79")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", chain, "-ar", str(SR), "-ac", "1", "-c:a", "flac", "-sample_fmt", "s32", os.path.join(D, "processed", f"vo_{lid}.flac")], check=True)
    out[lid] = dict(src_clip=[round(s0, 3), round(s1, 3)], onset=round(START[i] - s0, 3), speech=round(END[i] - START[i], 3), dur=round(s1 - s0, 3),
                    whisper=lid in WHISPER, key=({"word": KEY[lid][0], "at": round(KEY[lid][1] - s0, 3)} if lid in KEY else None))
    if lid == "v4_04": out[lid]["words"] = [[w, round(t - s0, 3)] for w, t in Q04]
json.dump(out, open(os.path.join(D, "odom-lines.json"), "w"), indent=1)
print("split", len(out), "lines; keys:", {k: v["key"] for k, v in out.items() if v["key"]})
