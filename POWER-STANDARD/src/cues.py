#!/usr/bin/env python3
"""VO take (config.VO) + word timings (production/words.json) -> the film's cue sheet.
 - splits the continuous take into the 11 script lines at the middle of each pause
 - places every line on the film timeline; every visual beat hangs off a spoken word
 - writes production/cues.json, production/pause_table.md and /dev/shm/ps/audio/vo_placed.wav (48 kHz, lines at film time)
 - beat 6's waveform is THIS film's VO around the word "word" (the portfolio clips have no audio)"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, VO, SHM
SR = 48000; FPS = 30
NW = [4, 7, 7, 10, 5, 5, 3, 7, 4, 3, 3]            # words per script line
W = json.load(open(os.path.join(R, 'production/words.json')))['words']
assert len(W) == sum(NW), f'expected {sum(NW)} words, whisper heard {len(W)}: re-check the take'
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', VO, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                                 capture_output=True).stdout, np.float32).astype(np.float64)
lines, i = [], 0
for n in NW:
    lines.append(W[i:i + n]); i += n
env = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same'))
thr = 10 ** (-40 / 20) * env.max()
def refine(lo, hi):
    seg = env[int(lo * SR):int(hi * SR)]; idx = np.nonzero(seg > thr)[0]
    return lo + idx[0] / SR, lo + idx[-1] / SR
def onset(t, back=0.12, fwd=0.10):
    """acoustic onset of a word near whisper's time t: first sample above -30 dB of the local peak after the quietest point just before"""
    i0 = int(max(0, t - back) * SR); i1 = int((t + fwd) * SR); seg = env[i0:i1]; q = int(np.argmin(seg[:int(back * SR) + 1]))
    pk = seg[q:].max(); idx = np.nonzero(seg[q:] > pk * 10 ** (-22 / 20))[0]
    return (i0 + q + idx[0]) / SR
src = []
for k, L in enumerate(lines):
    lo = 0.0 if k == 0 else (lines[k - 1][-1]['e'] + L[0]['s']) / 2
    hi = len(a) / SR if k == len(lines) - 1 else (L[-1]['e'] + lines[k + 1][0]['s']) / 2
    s, e = refine(lo, hi)
    src.append(dict(lo=lo, hi=hi, s=s, e=e, d=e - s, words=[(w['w'], max(0.0, w['s'] - s)) for w in L]))
def won(k, word, nth=0):
    hits = [t for w, t in src[k - 1]['words'] if w.lower().strip('.,') == word]
    if len(hits) <= nth: raise SystemExit(f'word {word!r} not found in line {k}')
    return hits[nth]
d = [None] + [x['d'] for x in src]
t = [None] * 12; e = [None] * 12; C = {}
def put(k, at): t[k] = at; e[k] = at + d[k]
fr = lambda x: round(round(x * FPS) / FPS, 4)
put(1, 0.90)
C['list'] = 0.30                                   # the index of services sets, one line at a time
put(2, e[1] + 0.80)
C['strike'] = [t[2] + won(2, 'no', i) for i in range(3)] + [e[2] + 0.25 + 0.18 * i for i in range(3)]   # three spoken, three silent
C['centre'] = e[2] + 0.80                          # only "Video" remains: it slides to centre and scales up
put(3, e[2] + 1.60)
C['open'] = t[3] + won(3, 'video') - 0.05          # the word opens like an aperture into the frame
put(4, e[3] + 1.00)
C['plates'] = [t[4] + won(4, w) - 0.08 for w in ('creators', 'streamers', 'brands')]
C['heroOut'] = C['plates'][0] - 0.75
put(5, e[4] + 1.40)
C['dark'] = e[4] + 0.22                            # the inspection table slides in
C['stop'] = t[5] + won(5, 'frame') + 0.04          # the strip stops with the cut on the hairline
C['run'] = C['dark'] + 0.50
put(6, e[5] + 1.35)
C['i6'] = e[5] + 0.45
# word onsets of line 6, refined on the audio itself (the caption demo is keyed to these)
L6 = src[5]
_w = lines[5][-1]['s']; _i0 = int((_w - 0.02) * SR); WORD = (_i0 + int(np.argmin(env[_i0:int((_w + 0.10) * SR)]))) / SR   # "word": the dip before its attack
w6 = [o for _, o in L6['words']]
w6[2] = onset(L6['s'] + w6[2]) - L6['s']; w6[4] = WORD - L6['s']
C['cap'] = [[w, fr(t[6] + o)] for (w, _), o in zip(L6['words'], w6)]
C['word'] = C['cap'][-1][1]
put(7, e[6] + 1.35)
C['i7'] = e[6] + 0.45
C['match'] = t[7] + won(7, 'matched') - 0.02       # the swatches align
put(8, e[7] + 1.45)
C['bone'] = e[7] + 0.35                            # back to the white sheet: the checklist
C['seal'] = t[8] + won(8, 'checked') + 0.02        # the seal presses on "checked"
C['ticks'] = [C['seal'] - 0.34 - 0.33 * (4 - i) for i in range(5)]
put(9, e[8] + 1.30)
C['listOut'] = e[8] + 0.45
C['one'] = t[9] - 0.06; C['done'] = t[9] + won(9, 'done') - 0.06
put(10, e[9] + 2.20)                               # the one deliberate stillness
C['sentOut'] = e[9] + 1.30
C['logo'] = t[10] - 0.20
put(11, e[10] + 0.60)
C['addr'] = t[11] - 0.05
C['fade'] = max(e[11] + 1.3, C['addr'] + 0.75 + 2.5)   # the address is fully set for >= 2.5 s
for k in list(C):
    if k in ('cap', 'word'): continue
    C[k] = [fr(x) for x in C[k]] if isinstance(C[k], list) else fr(C[k])
D = fr(C['fade'] + 0.45); C['D'] = D
C['t'] = [round(x, 3) for x in t[1:]]; C['e'] = [round(x, 3) for x in e[1:]]
# beat 6 waveform: the VO of line 6 itself, window = [line start - 0.30, line end + 0.35]
W0, W1 = L6['s'] - 0.30, L6['e'] + 0.35; seg = a[int(W0 * SR):int(W1 * SR)]; NB = 360
pk = np.array([np.abs(c).max() for c in np.array_split(seg, NB)]); pk = pk / pk.max()
C['wave'] = dict(t0=round(t[6] - 0.30, 4), t1=round(t[6] + L6['d'] + 0.35, 4), peaks=[round(float(x), 3) for x in pk])
os.makedirs(SHM + '/audio', exist_ok=True)
out = np.zeros(int(D * SR) + SR); f = int(0.012 * SR)
for k, x in enumerate(src, 1):
    pre = min(0.06, x['s'] - x['lo']); post = min(0.25, x['hi'] - x['e'])
    seg = a[int((x['s'] - pre) * SR):int((x['e'] + post) * SR)].copy()
    seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i0 = int((t[k] - pre) * SR); out[i0:i0 + len(seg)] += seg
sf.write(SHM + '/audio/vo_placed.wav', out[:int(D * SR)], SR, subtype='PCM_24')
gaps = [round(float(t[k + 1] - e[k]), 2) for k in range(1, 11)]; C['gaps'] = gaps
json.dump(C, open(os.path.join(R, 'production/cues.json'), 'w'), indent=1)
open(os.path.join(R, 'production/pause_table.md'), 'w').write('# VO pause table\n\n| after line | pause (s) | note |\n|---:|---:|---|\n' + ''.join(f"| {k + 1} | {g:.2f} | {'deliberate stillness (beat 9), limit 2.5' if k == 8 else ''} |\n" for k, g in enumerate(gaps)) + f'\nLead-in before line 1: {t[1]:.2f} s. After the last word: {D - e[11]:.2f} s (address hold). Film length {D:.2f} s.\n')
print('D', D, '\nline starts', C['t'], '\ngaps', gaps); print({k: v for k, v in C.items() if k not in ('wave', 't', 'e')})
