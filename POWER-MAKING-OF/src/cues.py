#!/usr/bin/env python3
"""VO take (config.VO) + word timings (production/words.json) -> the film's cue sheet.
 - splits the continuous take into the 11 script lines at the middle of each pause
 - places every line on the film timeline (picture-led breathing room; every visual beat hangs off a spoken word)
 - writes production/cues.json and /dev/shm/mk/audio/vo_placed.wav (48 kHz, lines at film time)"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, VO, SHM
SR = 48000
NW = [5, 8, 3, 3, 5, 3, 3, 14, 3, 7, 6]            # words per script line
W = json.load(open(os.path.join(R, 'production/words.json')))['words']
assert len(W) == sum(NW), f'expected {sum(NW)} words, whisper heard {len(W)}: re-check the take'
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', VO, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                                 capture_output=True).stdout, np.float32).astype(np.float64)
lines, i = [], 0
for n in NW:
    lines.append(W[i:i + n]); i += n
env = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same'))
thr = 10 ** (-40 / 20) * env.max()
def refine(lo, hi):      # first / last sample above threshold inside [lo, hi] seconds
    seg = env[int(lo * SR):int(hi * SR)]; idx = np.nonzero(seg > thr)[0]
    return lo + idx[0] / SR, lo + idx[-1] / SR
src = []
for k, L in enumerate(lines):
    lo = 0.0 if k == 0 else (lines[k - 1][-1]['e'] + L[0]['s']) / 2
    hi = len(a) / SR if k == len(lines) - 1 else (L[-1]['e'] + lines[k + 1][0]['s']) / 2
    s, e = refine(lo, hi)
    src.append(dict(lo=lo, hi=hi, s=s, e=e, d=e - s, words=[(w['w'], max(0.0, w['s'] - s)) for w in L]))
def won(k, word):        # onset of a word inside line k (1-based), seconds after the line's speech onset
    for w, t in src[k - 1]['words']:
        if w.lower().strip('.,') == word: return t
    raise SystemExit(f'word {word!r} not found in line {k}')
d = [None] + [x['d'] for x in src]
t = [None] * 12; e = [None] * 12; C = {}
def put(k, at): t[k] = at; e[k] = at + d[k]
# ---- v2 pacing: no silence between sentences longer than ~1.8 s, except the one hold after "a feeling" (<= 3.5 s)
put(1, 0.85)
put(2, e[1] + 0.36)
C['swap'] = e[2] - 0.30                      # the storyboard sheet is already sliding in as line 2 ends
put(3, e[2] + 0.36)
C['draw0'] = t[3] - 0.10; C['draw1'] = C['draw0'] + 1.85        # six panels in fast time-lapse bursts
put(4, e[3] + 1.25)
C['cut'] = t[4] + won(4, 'cut')              # first hard cut + first drum
BEAT = C['cut'] / 12                         # the score's pulse: 12 beats of piano + pizzicato before the cut
grid = lambda x, a, q=1.0: a + max(1, round((x - a) / (BEAT * q))) * BEAT * q
C['lift'] = C['cut'] - 0.50
put(5, e[4] + 0.38)
C['pop'] = t[5] + won(5, 'starts') - 0.25    # the clips fold up into paper dioramas
C['move'] = C['pop'] + 0.45
put(6, e[5] + 1.05)
C['brush'] = t[6] + won(6, 'color') - 0.10
C['sound'] = grid(e[6] + 1.40 + won(7, 'sound'), C['cut'], 0.5)   # full-bleed + stereo opens, on the beat grid
put(7, C['sound'] - won(7, 'sound'))
C['push'] = C['sound'] - 1.05
C['shot'] = C['sound'] + 5 * BEAT            # five cuts on five beats, then the held shot
C['feel'] = grid(e[7] + 1.40 + won(8, 'feeling'), C['sound'], 0.5)                  # the lift; RENDER reaches 100 %
put(8, C['feel'] - won(8, 'feeling'))
C['white'] = grid(e[8] + 2.25, C['feel'], 0.5)
put(9, C['white'] + 0.25)
C['logo'] = e[9] + 0.2
C['ink'] = grid(C['logo'] + 0.85, C['white'], 0.5)                                  # the mark inks solid on the cadence
put(10, C['ink'] - won(10, 'power'))
C['bar0'] = t[10] + won(10, 'make'); C['bar1'] = e[10] + 0.1
put(11, e[10] + 0.38)
C['live'] = t[11]; C['domain'] = t[11] + won(11, 'powerstudios') - 0.05; C['mail'] = C['domain'] + 0.3
C['twist'] = max(e[11] + 1.1, C['mail'] + 2.6)                                      # address readable >= 2.5 s before the camera pulls back
C['fadeout'] = C['twist'] + 1.05
C['beats'] = dict(beat=BEAT, cut=C['cut'], sound=C['sound'], shot=C['shot'], feel=C['feel'], white=C['white'], ink=C['ink'], fadeout=C['fadeout'])
FPS = 30
for k in C:
    if k != 'beats': C[k] = round(round(C[k] * FPS) / FPS, 4)      # every visual beat on a frame
D = round((C['fadeout'] + 1.35) * FPS + 0.5) / FPS
C['D'] = round(D, 4)
C['type'] = [[w, round(t[1] + o, 3)] for w, o in src[0]['words']]   # typing follows the spoken words
C['t'] = [round(x, 3) for x in t[1:]]; C['e'] = [round(x, 3) for x in e[1:]]
json.dump(C, open(os.path.join(R, 'production/cues.json'), 'w'), indent=1)
os.makedirs(SHM + '/audio', exist_ok=True)
out = np.zeros(int(D * SR)); f = int(0.012 * SR)
for k, x in enumerate(src, 1):
    pre = min(0.06, x['s'] - x['lo']); post = min(0.22, x['hi'] - x['e'])
    seg = a[int((x['s'] - pre) * SR):int((x['e'] + post) * SR)].copy()
    seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i0 = int((t[k] - pre) * SR); out[i0:i0 + len(seg)] += seg
sf.write(SHM + '/audio/vo_placed.wav', out, SR, subtype='PCM_24')
gaps = [round(float(t[k + 1] - e[k]), 2) for k in range(1, 11)]
C['gaps'] = gaps
json.dump(C, open(os.path.join(R, 'production/cues.json'), 'w'), indent=1)
open(os.path.join(R, 'production/pause_table.md'), 'w').write('# VO pause table (v2)\n\n| after line | pause (s) |\n|---:|---:|\n' + ''.join(f'| {k + 1} | {g:.2f} |\n' for k, g in enumerate(gaps)) + f'\nLead-in before line 1: {t[1]:.2f} s. After the last word: {D - e[11]:.2f} s (address hold, then the closing twist).\n')
print('D', D, '\nline starts', C['t'], '\ngaps', gaps); print({k: v for k, v in C.items() if k not in ('type', 't', 'e', 'beats')}, 'bpm', round(60 / BEAT, 2))
