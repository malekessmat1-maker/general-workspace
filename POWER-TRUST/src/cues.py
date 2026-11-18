#!/usr/bin/env python3
"""Measures everything the picture needs from real data and writes production/cues.json: caption times (never before the spoken onset), waveforms, the breath's position,
the caption frame and the word onset in POWER's edit, its cuts and word timings for the signature image."""
import json, subprocess, numpy as np
from config import *; from audiolib import *; import stems
C = dict(T=T, D=D, BEAT=BEAT, LC0=LC0)
def env(x, w=.005, band=None):
    m = x.mean(1) if x.ndim == 2 else x
    if band: m = filt(m, 'band', band, 4)
    n = int(w * SR); return 20 * np.log10(np.sqrt((m[:len(m) // n * n].reshape(-1, n) ** 2).mean(1)) + 1e-9)
def peaks(x, t0, t1, bins):
    m = np.abs(x.mean(1) if x.ndim == 2 else x)[int(t0 * SR):int(t1 * SR)]; k = len(m) // bins; return [round(float(v), 4) for v in m[:k * bins].reshape(bins, k).max(1)]
# captions: on the placed voice-over, onset = first 5 ms window above -42 dBFS at or after the planned start, shown on the next whole frame
vo = stems.vo_track(); e = env(vo); caps = []; log = []
for a, b, at, lines in VOSEG:
    for txt, on in lines:
        t = at + on - a; i = int((t - .03) / .005)
        while e[i] < -42: i += 1
        onset = i * .005; show = np.ceil(onset * 30 + .2) / 30; caps.append([round(show, 4), txt]); log.append((txt, onset, show))
ends = {}
for a, b, at, lines in VOSEG:
    for k, (txt, on) in enumerate(lines): ends[txt] = at + (lines[k + 1][1] - a if k + 1 < len(lines) else b - a + .45)
C['CAPS'] = [[s, txt, round(min(ends[txt], (caps[i + 1][0] if i + 1 < len(caps) else 99)), 3)] for i, (s, txt) in enumerate(caps)]
open(R + '/production/caption-timing.log', 'w').write('\n'.join(f'{(s - o) * 1000:+6.0f} ms  onset {o:7.3f}  shown {s:7.3f}  {t}' for t, o, s in log) + f'\nearly: {sum(s < o for t, o, s in log)}\n')
C['VOSEG'] = [[at, at + b - a] for a, b, at, _ in VOSEG]
# D2: voice + breath, exactly as mixed
br, bat = stems.breath(); x = vo.copy(); i = int(bat * SR); x[i:i + len(br)] += br; be = env(br, .01); on = np.where(be > be.max() - 14)[0]
C['W2'] = dict(t0=14.7, t1=18.3, pk=peaks(x, 14.7, 18.3, 560), b0=round(bat + on[0] * .01, 3), b1=round(bat + (on[-1] + 1) * .01, 3))
# D4: POWER's edit. Caption frame = first frame with the orange word; onset = first 5 ms window 8 dB above the dip before it (speech band)
lc = load(PORTF + '/level-complex-full.mp4'); le = env(lc, .005, [300, 4000]); i0 = int(1.74 / .005) + int(np.argmin(le[int(1.74 / .005):int(1.86 / .005)])); i = i0
while le[i] < le[i0] + 8: i += 1
raw = subprocess.run(['ffmpeg', '-v', 'error', '-t', '2.4', '-i', PORTF + '/level-complex-full.mp4', '-vf', 'crop=560:200:700:60', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
v = np.frombuffer(raw, np.uint8).reshape(-1, 200, 560, 3).astype(int); org = ((v[..., 0] > 200) & (v[..., 1] > 90) & (v[..., 1] < 190) & (v[..., 2] < 120)).sum((1, 2)); cf = int(np.argmax(org > 300))
C['W4'] = dict(onset=round(i * .005, 4), capf=cf, pk=peaks(lc, 1.0, 2.2, 400), t0=1.0, t1=2.2)
# signature: the edit's real cuts (frame-difference spikes), words and waveform over its first 12 s
raw = subprocess.run(['ffmpeg', '-v', 'error', '-t', '12', '-i', PORTF + '/level-complex-full.mp4', '-vf', 'scale=96:54,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
g = np.frombuffer(raw, np.uint8).reshape(-1, 54, 96).astype(float); d = np.abs(np.diff(g, axis=0)).mean((1, 2)); cuts = [int(k + 1) for k in range(14, len(d) - 6) if d[k] > 9 and d[k] == d[k - 6:k + 7].max()]
C['SIG'] = dict(cuts=[round(k / 30, 3) for k in cuts], pk=peaks(lc, 0, 12, 480), words=[[w[1], w[2]] for w in json.load(open(R + '/production/lc_words.json')) if w[2] < 12])
json.dump(C, open(CUES, 'w')); print(open(R + '/production/caption-timing.log').read()); print('W2 breath', C['W2']['b0'], C['W2']['b1'], '| W4 onset', C['W4']['onset'], 'caption frame', cf, f'= {cf / 30:.4f} s', '| cuts', C['SIG']['cuts'], '| words', len(C['SIG']['words']))
