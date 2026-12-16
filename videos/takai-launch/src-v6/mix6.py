"""TAKAI v6 "EARNED" audio, driven by the picture timeline (film6.py timeline -> timeline.json).
One Pixabay music track (orchestral, apalonbeats, 633814) cut to the story + real-recording Mixkit SFX.
-14 LUFS integrated, true peak <= -3 dBTP before AAC.   python3 mix6.py timeline.json out.wav"""
import sys, os, subprocess, wave, json, math
import numpy as np
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
import scipy.signal as ss

SR = 48000
TL = json.load(open(sys.argv[1]))
END = TL['end']
M = TL['marks']
WORK = '/home/user/tools/takai-work-v6'
MUSIC = WORK + '/music/m633814.mp3'
SX = WORK + '/sfx/mk'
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
def snd(path):
    if path not in _c: _c[path] = load(path)
    return _c[path].copy()


def seg(path, a, b, fi=0.005, fo=0.02):
    x = snd(path)[int(a * SR):int(b * SR)].copy()
    return fade(x, fi, fo)


def peak_t(x):
    e = np.abs(x).max(1); k = int(0.005 * SR)
    return np.argmax(np.convolve(e, np.ones(k) / k, 'same')) / SR


def norm_peak(x, to=-6.0):
    return x * db(to) / (np.abs(x).max() + 1e-9)


def hitp(x, t, g):
    """Place x so its peak lands on t."""
    put(x, t - peak_t(x), g)


# ---------------- music
mus = snd(MUSIC)
def mseg(a, b, fi=0.01, fo=0.01):
    return fade(mus[int(a * SR):int(b * SR)].copy(), fi, fo)

BREAK, REENTRY = 64.0, 74.70           # the hush and the full re-entry in the source
t_in = M['alarm_off'] + 0.05
srcA = BREAK - (M['keys'] - t_in)      # the hush lands on the keys cut
A = mseg(srcA, 68.08, 0.6, 0.06)
ramp = np.linspace(db(-7), 1.0, len(A))[:, None]           # the build: pushed up through the grind
k = int((M['keys'] - t_in) * SR)
ramp[k:] = 1.0
put(A * ramp, t_in, 0.0)
tB = t_in + (68.08 - srcA) - 0.03
# repeat three beats of the hush so the full re-entry lands on the first drive
srcB = REENTRY - (M['drive'] - tB)
put(mseg(srcB, 74.70 + (M['turn'] - M['drive']), 0.06, 0.008), tB, 0.0)
# heal / resolution / logo: the theme returns and decays into the outro
srcC = 144.08
put(mseg(srcC, srcC + (END - M['heal']), 0.12, 1.2), M['heal'], -3.5)

# ---------------- SFX (real recordings, Mixkit)
alarm = seg(SX + '988.mp3', 0.0, M['alarm_off'] - M['alarm'], 0.005, 0.01)
put(alarm, M['alarm'], -11)
put(seg(SX + '1558.mp3', 0.0, 1.2, 0.01, 0.2), M['key_touch'] - 0.15, -9)          # keys into the hand
put(seg(SX + '1492.mp3', 0.0, 1.38, 0.05, 0.3), M['flare'] - 0.6, -18)             # light swells
hitp(seg(SX + '1559.mp3', 0.0, 4.8, 0.005, 0.4), M['drive'] + 0.45, -9)            # ignition catches
for s in TL['shots']:
    d = s['t1'] - s['t0']
    if s['src'] == 'mk52427.mp4':
        put(seg(SX + '1538.mp3', 0.3, 0.3 + d + 0.6, 0.05, 0.4), s['t0'], -16)
    if s['src'] == 'mk41563.mp4':
        put(seg(SX + '1484.mp3', 0.0, d + 0.3, 0.1, 0.3), s['t0'] - 0.1, -20)
# the turn: dead air, then the threat
put(seg(SX + '1296.mp3', 0.0, M['storm'] - M['turn'] + 0.4, 0.4, 0.4), M['turn'] + 0.15, -12)
put(seg(SX + '400.mp3', 0.0, 4.2, 0.02, 0.5), M['storm'] - 0.05, -7)
put(seg(SX + '1265.mp3', 10.0, 10.0 + M['impact_cg'] - M['hail'] + 0.2, 0.05, 0.1), M['hail'], -6)
put(seg(SX + '2399.mp3', 2.0, 2.0 + M['impact_cg'] - M['hail'], 0.2, 0.1), M['hail'] + 0.4, -10)
put(seg(SX + '403.mp3', 0.0, 2.0, 0.02, 0.3), M['storm'] + 2.4, -12)
hitp(seg(SX + '1143.mp3', 0.0, 4.1, 0.05, 0.05), M['contact'], -6)                  # the stone arrives
hitp(norm_peak(snd(SX + '788.mp3'), -3), M['contact'], -2)                          # impact
hitp(snd(SX + '2183.mp3'), M['contact'] + 0.01, -10)
# hard cut to silence
c = int(M['cut'] * SR); out[c:int((M['cut'] + 0.9) * SR)] = 0
out[c - int(0.004 * SR):c] *= np.linspace(1, 0, int(0.004 * SR))[:, None]
hitp(snd(SX + '498.mp3'), M['cut'] + 0.9 + 0.12, -9)                                 # UNTOUCHABLE.
c = int((M['cut'] + 0.9) * SR); out[int(M['cut'] * SR):c] = 0
# night ambience under the resolution
put(seg(SX + '2678.mp3', 20.0, 20.0 + M['claims'] - M['res'] + 1.0, 0.8, 1.0), M['res'], -24)
put(seg(SX + '1492.mp3', 0.0, 1.38, 0.05, 0.3), M['logo'] + 0.2, -16)

tl = int(1.0 * SR)
out[N - tl:] *= np.linspace(1, 0, tl)[:, None] ** 2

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
