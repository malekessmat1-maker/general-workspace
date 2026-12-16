"""TAKAI v3 "THE OWNER'S MIND" audio: two Pixabay music edits + real-recording Pixabay SFX.
-14 LUFS integrated, true peak <= -1 dBTP.   python3 mix3.py out.wav"""
import sys, subprocess, wave
import numpy as np
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
import scipy.signal as ss

SR = 48000
END = 58.0
WORK = '/home/user/tools/takai-work'
V3 = WORK + '/v3'
TENSE = V3 + '/music/crime-scene-anxious-heartbeat-dark-thriller-180565.mp3'
WARM = V3 + '/music/inspiring-ambient-153637.mp3'
SFX = V3 + '/sfx/'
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
    if name not in _c: _c[name] = load(SFX + name + '.mp3')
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


def varispeed(x, r0, r1):
    """Play x with a playback rate ramping r0 -> r1 (the heart speeds up)."""
    n = len(x); pos = []; p = 0.0; i = 0
    while p < n - 1:
        pos.append(p); r = r0 + (r1 - r0) * min(1.0, p / n); p += r
    pos = np.array(pos)
    return np.stack([np.interp(pos, np.arange(n), x[:, c]) for c in range(2)], 1).astype(np.float32)


CUT = 29.05     # hard cut to silence + black
# ---------------- music
music(TENSE, 0.0, 20.6, 0.6, 1.8, 0.25, -7.0)              # act 1: low, uneasy
music(TENSE, 56.0, 56.0 + CUT - 20.4, 20.4, 0.2, 0.008, -2.5)  # act 2: the denser section, cut dead at CUT
music(WARM, 12.2, 12.2 + (END - 33.0), 33.0, 1.2, 2.2, -3.0)   # act 3: release; the lift (src 17) lands on "Breathe." ~38

# ---------------- heart, breath, tinnitus
bed('people-real-heartbeat-sound-17663', 0.0, 20.5, -9, ss_=3.0, fi=0.5, fo=0.3)
hb = sfx('film-special-effects-rapid-heartbeat-151928')
while len(hb) < 10 * SR:
    hb = np.concatenate([hb, sfx('film-special-effects-rapid-heartbeat-151928')])
hb = varispeed(hb, 1.0, 1.45)[:int((CUT - 20.4) * SR)]
put(fade(hb, 0.2, 0.006), 20.4, -6)
hit('people-male-breathing-84775', 0.2, -14, align='start', fi=0.3, fo=0.6)
hit('people-breathing-6811', 26.4, -12, align='start', dur=CUT - 26.4, fi=0.2, fo=0.006)
tn = sfx('film-special-effects-tinnitus-7048')[:int((CUT - 25.6) * SR)]
tn *= np.linspace(0.0, 1.0, len(tn))[:, None] ** 2
put(fade(tn, 0.0, 0.006), 25.6, -16)

# ---------------- act 1 obsessions
hit('film-special-effects-car-tyre-stones-roll-2-171125', 5.9, -10, align='start', fi=0.1, fo=0.5)
hit('film-special-effects-single-rock-hit-dirt-2-83898', 6.55, -8)
hit('film-special-effects-single-rock-hit-dirt-2-83898', 7.35, -12)
bed('city-car-wash-57527', 11.2, 13.7, -12, ss_=2.0, fi=0.08, fo=0.25)
hit('city-closing-car-door-47503', 18.95, -10)

# ---------------- act 2 scan: a thump on every freeze, gravel/door/wash under the right plates
for tf in (20.85, 22.05, 23.25, 24.45, 25.65, 27.10, 28.00, 28.80):
    hit('film-special-effects-heartbeat-single-383748', tf, -4)
hit('film-special-effects-car-door-close-6929', 20.62, -8)
hit('film-special-effects-gravel-93504', 22.8, -12, align='start', dur=1.2, fo=0.3)
bed('city-car-wash-recorded-from-inside-the-car-133372', 25.2, 26.4, -12, ss_=20.0, fi=0.05, fo=0.1)
for ft in (21.43, 23.83, 26.23):   # intrusive flash: the stone
    hit('film-special-effects-single-rock-hit-dirt-2-83898', ft, -5)

# ---------------- the silence: two faint heartbeats only
hit('film-special-effects-heartbeat-single-383748', 30.2, -18)
hit('film-special-effects-heartbeat-single-383748', 32.1, -22)

# ---------------- act 3 release
hit('film-special-effects-car-tyre-stones-roll-2-171125', 40.0, -20, align='start', fi=0.3, fo=0.8)
bed('nature-rain-on-a-car-roof-nature-sounds-8448', 42.2, 44.9, -18, fi=0.3, fo=0.4)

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
    if true_peak(out) <= -2.0: break
    out = limiter(out, -2.4 - 0.3 * it); norm()
L = meter.integrated_loudness(out.astype(np.float64)); tp = true_peak(out)
print(f'integrated {L:.2f} LUFS, true peak {tp:.2f} dBTP')
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
