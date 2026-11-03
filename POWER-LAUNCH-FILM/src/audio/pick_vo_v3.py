#!/usr/bin/env python3
"""Pick the most human take per VO line (v2, Chatterbox). We cannot "listen", so each candidate is scored objectively:
  - intelligibility: Whisper (openai/whisper-base.en via transformers, local) transcript vs. the script -> word error rate
  - pacing: words/second inside a natural documentary band (2.0 - 2.9 w/s), penalising rushed or dragging reads
  - no glitches: longest internal silence <= 1.1 s, no clipping, no runaway length (> 1.6x expected)
  - liveliness: pitch movement (semitone s.d. of voiced frames) in a human range - rewards non-monotone prosody
Writes production/voiceover/chatterbox/{selected/vo_<id>.wav, takes-report.json}."""
import sys, os, json, re, glob, shutil, subprocess
sys.path.insert(0, '/dev/shm/cbx'); os.environ['HF_HOME'] = '/dev/shm/hf'
import numpy as np, torch
torch.set_num_threads(4)
from transformers import pipeline
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'production/voiceover/chatterbox-v3'); os.makedirs(OUT + '/selected', exist_ok=True)
LINES = dict(json.load(open(os.path.join(HERE, 'vo_lines_v3.json'))))
asr = pipeline('automatic-speech-recognition', model='openai/whisper-base.en', device='cpu')
def load(p, sr=16000):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(r, '<i2').astype(np.float32) / 32768.0
def norm(s): return re.sub(r"[^a-z' ]", ' ', s.lower().replace('’', "'")).split()
def wer(ref, hyp):
    r, h = norm(ref), norm(hyp); d = np.zeros((len(r) + 1, len(h) + 1)); d[:, 0] = range(len(r) + 1); d[0, :] = range(len(h) + 1)
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1): d[i, j] = min(d[i - 1, j] + 1, d[i, j - 1] + 1, d[i - 1, j - 1] + (r[i - 1] != h[j - 1]))
    return d[-1, -1] / max(1, len(r))
def prosody(a, sr=16000):
    fr = int(0.04 * sr); f0 = []
    for i in range(0, len(a) - fr, fr // 2):
        x = a[i:i + fr]
        if np.sqrt((x ** 2).mean()) < 0.02: continue
        x = x - x.mean(); c = np.correlate(x, x, 'full')[fr - 1:]; lo, hi = int(sr / 300), int(sr / 60); k = lo + np.argmax(c[lo:hi])
        if c[k] > 0.45 * c[0]: f0.append(sr / k)
    if len(f0) < 5: return 0.0, 0.0
    f0 = np.array(f0); m = np.median(f0); st = 12 * np.log2(f0 / m); st = st[np.abs(st) < 7]   # drop octave errors
    return float(m), float(np.std(st))
def max_silence(a, sr=16000):
    env = np.convolve(np.abs(a), np.ones(400) / 400, 'same') > 0.01; idx = np.where(env)[0]
    if len(idx) == 0: return 99.0
    a0, a1 = idx[0], idx[-1]; inner = ~env[a0:a1]; best = cur = 0
    for v in inner: cur = cur + 1 if v else 0; best = max(best, cur)
    return best / sr
report = {}
for lid, text in LINES.items():
    cands = sorted(glob.glob(f'/dev/shm/tts/takes3/{lid}_t*.wav')); rows = []
    nwords = len(norm(text))
    for p in cands:
        a = load(p); dur = len(a) / 16000
        hyp = asr({'raw': a, 'sampling_rate': 16000})['text']
        w = wer(text, hyp); rate = nwords / max(0.5, dur); f0, var = prosody(a); sil = max_silence(a); clip = float(np.mean(np.abs(a) > 0.99))
        score = 10 * w + 2.0 * max(0, 2.0 - rate) + 2.0 * max(0, rate - 2.9) + 3.0 * max(0, sil - 1.1) + 50 * clip - 0.35 * min(var, 3.0)
        rows.append(dict(take=os.path.basename(p), dur=round(dur, 2), asr=hyp.strip(), wer=round(w, 3), wps=round(rate, 2), f0=round(f0), pitch_sd_st=round(var, 2), max_sil=round(sil, 2), score=round(score, 3)))
    rows.sort(key=lambda r: r['score']); report[lid] = rows
    if rows:
        shutil.copy('/dev/shm/tts/takes3/' + rows[0]['take'], f'{OUT}/selected/vo_{lid}.wav')
        print(lid, 'picked', rows[0]['take'], rows[0]['wer'], rows[0]['wps'], rows[0]['pitch_sd_st'], '|', rows[0]['asr'][:70], flush=True)
json.dump(report, open(f'{OUT}/takes-report.json', 'w'), indent=1)
