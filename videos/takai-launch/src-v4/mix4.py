"""TAKAI v4 "THE OWNER'S MIND" audio, driven by the picture timeline (film4.py timeline -> timeline.json).
Two Pixabay music edits + real-recording Pixabay SFX. -14 LUFS integrated, true peak <= -2 dBTP (AAC-safe).
python3 mix4.py timeline.json out.wav"""
import sys, subprocess, wave
import numpy as np
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
import scipy.signal as ss

SR = 48000
import json
TL = json.load(open(sys.argv[1]))
END = TL['end']
M = TL['marks']
WORK = '/home/user/tools/takai-work'
V3 = WORK + '/v3'
TENSE = V3 + '/music/crime-scene-anxious-heartbeat-dark-thriller-180565.mp3'
WARM = V3 + '/music/inspiring-ambient-153637.mp3'
SFX = V3 + '/sfx/'
SFX4 = WORK + '/v4/sfx/'
N = int(END * SR)
out = np.zeros((N, 2), np.float32)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def fade(x, fi, fo):
    n = len(x); fi = min(int(fi * SR), n); fo = min(int(fo * SR), n)
    if fi: x[:fi] *= np.linspace(0, 1, fi)[:, None] ** 2
    if fo: x[n - fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    return x


def db(g): return 10 ** (g / 20)


def put(x, t, g=0.0):
    s = int(round(t * SR))
    if s < 0: x = x[-s:]; s = 0
    e = min(N, s + len(x))
    if e > s: out[s:e] += x[:e - s] * db(g)



_c = {}
def sfx(name):
    if name not in _c: _c[name] = load((SFX4 if name.startswith(('shutter', 'switch')) else SFX) + name + '.mp3')
    return _c[name].copy()


def peak_t(x):
    e = np.abs(x).max(1); k = int(0.01 * SR)
    return np.argmax(np.convolve(e, np.ones(k) / k, 'same')) / SR


def hit(name, t, g, align='peak', dur=None, fi=0.0, fo=0.15):
    x = sfx(name)
    if dur: x = x[:int(dur * SR)]
    x = fade(x, fi, fo)
    put(x, t - {'peak': peak_t(x), 'start': 0.0, 'end': len(x) / SR}[align], g)


def bed(name, t0, t1, g, ss_=0.0, fi=0.6, fo=0.8):
    x = sfx(name)
    need = int((t1 - t0) * SR)
    while len(x) < need + int(ss_ * SR):
        x = np.concatenate([x, sfx(name)])
    x = x[int(ss_ * SR):int(ss_ * SR) + need]
    put(fade(x, fi, fo), t0, g)




def music(path, a, b, d, fi, fo, g):
    m = load(path)
    put(fade(m[int(a * SR):int(b * SR)].copy(), fi, fo), d, g)


def shot_t0(key):
    return [s['t0'] for s in TL['shots'] if key in s['src']]


CUT = M['cut']
# ---------------- music: tense (acts 1-2), dead cut, warm release whose downbeat (src 17.50) lands on the "Breathe." cut
music(TENSE, 0.0, M['act2'] + 0.2, 0.5, 1.8, 0.25, -8.0)
seg = load(TENSE)[int(56.0 * SR):int((56.0 + CUT - M['act2'] + 0.01) * SR)].copy()
ramp = np.linspace(0, 1, len(seg))[:, None]
seg *= db(-3.0 + 4.0 * ramp ** 2)                        # swells into the cut
put(fade(seg, 0.2, 0.0), M['act2'], 0.0)
release = M['heal'] - 1.0
music(WARM, 17.50 - (M['breathe'] - release), 17.50 + (END - M['breathe']), release, 1.6, 2.4, -3.0)

# ---------------- heart
for hb in TL['heart']:
    if hb < M['act2']:
        g = -17
    elif hb < CUT:
        g = -9 + 6 * (hb - M['act2']) / (CUT - M['act2'])
    else:
        g = -12
    hit('film-special-effects-heartbeat-single-383748', hb, g)
hit('people-male-breathing-84775', 0.2, -14, align='start', fi=0.3, fo=0.6)
br = sfx('people-breathing-6811')
need = int((CUT - M['again']) * SR)
while len(br) < need: br = np.concatenate([br, sfx('people-breathing-6811')])
put(fade(br[:need], 0.3, 0.0), M['again'], -10)

# ---------------- act 1 details
for t0 in shot_t0('41571'):
    if t0 < M['act2']:
        hit('film-special-effects-car-tyre-stones-roll-2-171125', t0, -11, align='start', fi=0.1, fo=0.5)
        hit('film-special-effects-single-rock-hit-dirt-2-83898', t0 + 0.9, -9)
        hit('film-special-effects-single-rock-hit-dirt-2-83898', t0 + 2.1, -13)
        hit('film-special-effects-single-rock-hit-dirt-2-83898', t0 + 3.0, -15)

# ---------------- act 2: every lock gets a mechanical shutter click + a low thump
for lt in TL['locks']:
    hit('shutter-still-417849', lt, -5, dur=0.35, fo=0.08)
    hit('film-special-effects-heartbeat-single-383748', lt + 0.02, -7)
scans = [s for s in TL['shots'] if s['kind'] == 'scan']
hit('film-special-effects-car-door-close-6929', scans[0]['t0'] + 0.35, -9)
hit('film-special-effects-gravel-93504', scans[1]['t0'], -13, align='start', dur=1.5, fo=0.4)
bed('city-car-wash-recorded-from-inside-the-car-133372', scans[2]['t0'], scans[2]['t1'], -13, ss_=20.0, fi=0.05, fo=0.3)
for ft in TL['flashes']:
    hit('film-special-effects-single-rock-hit-dirt-2-83898', ft, -5)
# the rewind: a real shutter burst played backwards, chopped into stutters
rb = sfx('shutter-burst-417890')[::-1].copy()
need = int((CUT - M['again']) * SR)
while len(rb) < need: rb = np.concatenate([rb, rb])
rb = rb[:need]
k = int(0.85 * SR)
for i in range(0, need, k):                 # each rewind chunk restarts: audible loop
    rb[i:i + int(0.03 * SR)] *= 0.2
put(fade(rb, 0.05, 0.0), M['again'], -12)

# ---------------- the cut: a door slam peaks exactly on the cut, then digital silence
x = sfx('film-special-effects-car-door-close-6929')
pk = int(peak_t(x) * SR)
x = x[:pk + int(0.06 * SR)]
x[-int(0.04 * SR):] *= np.linspace(1, 0, int(0.04 * SR))[:, None]
put(x, CUT - pk / SR, -2)
s0 = int((CUT + 0.06) * SR)
out[s0:int((CUT + 1.4) * SR)] = 0.0             # true silence after the hit
hit('film-special-effects-heartbeat-single-383748', CUT + 2.6, -20)
hit('film-special-effects-heartbeat-single-383748', CUT + 6.9, -22)

# ---------------- the turn: slow heart (already in HEART), lock click, release exhale
hit('people-male-breathing-84775', M['heal'] - 1.0, -12, align='start', fi=0.1, fo=0.8)

# ---------------- act 3 details
for t0 in shot_t0('dirt58111'):
    if t0 > M['heal']:
        hit('film-special-effects-car-tyre-stones-roll-2-171125', t0 + 0.3, -21, align='start', fi=0.3, fo=0.8)

tail = int(1.2 * SR)
out[N - tail:] *= np.linspace(1, 0, tail)[:, None] ** 2

# ---------------- loudness
meter = pyln.Meter(SR)
def norm():
    global out
    L = meter.integrated_loudness(out.astype(np.float64)); out *= db(-14.0 - L)


def true_peak(x):
    return 20 * np.log10(np.abs(ss.resample_poly(x, 4, 1, axis=0)).max() + 1e-12)


def limiter(x, ceiling_db=-1.4, look=0.005, rel=0.08):
    c = db(ceiling_db)
    need = np.minimum(1.0, c / np.maximum(np.abs(x).max(1), 1e-9))
    g = minimum_filter1d(need, size=2 * int(look * SR) + 1)
    r = np.exp(-1 / (rel * SR)); sm = np.empty_like(g); cur = 1.0
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * r
        sm[i] = cur
    return x * sm[:, None]


norm()
for it in range(6):
    if true_peak(out) <= -3.0: break
    out = limiter(out, -3.4 - 0.3 * it); norm()
L = meter.integrated_loudness(out.astype(np.float64)); tp = true_peak(out)
print(f'integrated {L:.2f} LUFS, true peak {tp:.2f} dBTP')
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
