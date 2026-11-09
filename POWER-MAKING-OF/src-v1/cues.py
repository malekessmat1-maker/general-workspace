#!/usr/bin/env python3
"""VO take (config.VO) + word timings (production/words.json) -> the film's cue sheet.
 - splits the continuous take into the 11 script lines at the middle of each pause
 - places every line on the film timeline (picture-led breathing room; every visual beat hangs off a spoken word)
 - writes production/cues.json and /dev/shm/pm/audio/vo_placed.wav (48 kHz, lines at film time)"""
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
put(1, 1.45)
put(2, e[1] + 0.60)
put(3, e[2] + 0.55)
C['swap'] = e[2] + 0.05                      # storyboard sheet slides over the script
C['draw0'] = t[3] + 0.20; C['draw1'] = C['draw0'] + 4.1
put(4, C['draw1'] - 0.05)
C['cut'] = t[4] + won(4, 'cut')              # first hard cut + first drum
BEAT = C['cut'] / 16                         # the score's pulse: 16 beats of felt piano before the cut; every later section is whole beats
grid = lambda x, a: a + max(1, round((x - a) / BEAT)) * BEAT
C['lift'] = C['cut'] - 0.62
put(5, C['cut'] + 0.80)
C['move'] = t[5] + won(5, 'starts')
put(6, e[5] + 1.05)
C['brush'] = t[6] + won(6, 'color') - 0.05
C['sound'] = grid(max(e[6] + 0.5, C['brush'] + 2.55) + won(7, 'sound'), C['cut'])   # full-bleed + stereo opens, on a downbeat
put(7, C['sound'] - won(7, 'sound'))
C['push'] = C['sound'] - 1.45
C['shot'] = C['sound'] + 4 * BEAT            # UI falls away, the held shot
C['feel'] = grid(C['shot'] + 0.40 + won(8, 'feeling'), C['shot'])                    # the lift; RENDER reaches 100 %
put(8, C['feel'] - won(8, 'feeling'))
C['white'] = C['feel'] + 6 * BEAT
put(9, C['white'] + 0.45)
C['ink'] = grid(e[9] + 0.35 + 1.15 + won(10, 'power'), C['white'])                   # the mark inks solid on the final chord
put(10, C['ink'] - won(10, 'power'))
C['logo'] = t[10] - 1.15
C['bar0'] = t[10] + won(10, 'make'); C['bar1'] = e[10] + 0.1
put(11, e[10] + 0.55)
C['live'] = t[11]; C['domain'] = t[11] + won(11, 'powerstudios') - 0.05; C['mail'] = e[11] - 0.2
C['beats'] = dict(beat=BEAT, cut=C['cut'], sound=C['sound'], shot=C['shot'], feel=C['feel'], white=C['white'], ink=C['ink'])   # unrounded, for the score
FPS = 30
for k in C:
    if k != 'beats': C[k] = round(round(C[k] * FPS) / FPS, 4)      # every visual beat on a frame
D = round((e[11] + 2.5) * FPS + 0.5) / FPS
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
gaps = [round(t[k + 1] - e[k], 2) for k in range(1, 11)]
print('D', D, '\nline starts', C['t'], '\ngaps', gaps); print({k: v for k, v in C.items() if k not in ('type', 't', 'e', 'beats')}, 'bpm', round(60 / BEAT, 2))
