"""TAKAI v5 "DAY ONE" audio, driven by the picture timeline (film5.py timeline -> timeline.json).
One Pixabay music track (Piano And Strings, AtlasAudio, 625724) cut to the story + real-recording SFX.
-14 LUFS integrated, true peak <= -3 dBTP before AAC.   python3 mix5.py timeline.json out.wav"""
import sys, os, subprocess, wave, json, math
import numpy as np
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
import scipy.signal as ss

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film5                                     # counter value curve, for the odometer ticks

SR = 48000
TL = json.load(open(sys.argv[1]))
END = TL['end']
M = TL['marks']
WORK = '/home/user/tools/takai-work'
MUSIC = WORK + '/v5/music/piano-strings-625724.mp3'
S5, S3, S1 = WORK + '/v5/sfx/', WORK + '/v3/sfx/', WORK + '/sfx/'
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


# ---------------- music: act 1 (Day 1 .. Day 30), cut dead at Day 112
mus = snd(MUSIC)
a0 = 0.0
put(fade(mus[int(a0 * SR):int((a0 + M['d112'] - M['music_in']) * SR)].copy(), 1.5, 0.03), M['music_in'], -1.0)
# re-entry: the big string entry (onset at src 37.64) lands on the montage cut
ENTRY = 37.64
BEAT = TL['beat']
land = M['land']
src_land = ENTRY + (land - M['montage'])
pre = 0.25
put(fade(mus[int((ENTRY - pre) * SR):int((src_land + 0.06) * SR)].copy(), 0.12, 0.06), M['montage'] - pre, 0.0)
# resolve: jump on the beat grid to just before the section ends (src 105.5), so the strings fall away under
# "Still looks like Day 1." and the quiet piano carries the claims; the last build rises under the logo
k = round((104.6 - ENTRY) / BEAT)
src_b = ENTRY + k * BEAT + (src_land - (ENTRY + round((src_land - ENTRY) / BEAT) * BEAT))
tail = mus[int((src_b - 0.06) * SR):int((src_b + END - land + 0.1) * SR)].copy()
put(fade(tail, 0.06, 1.4), land - 0.06, 0.0)
print(f'music: act1 0..{M["d112"] - M["music_in"]:.2f}, re-entry {ENTRY} at {M["montage"]}, land src {src_land:.2f} -> {src_b:.2f}')

# ---------------- cold open: fob, engine, idle
FOB = S5 + 'fob.mp3'
chirp = norm_peak(seg(FOB, 9.02, 9.45, 0.004, 0.08), -6)
hitp(chirp, M['fob'], -2)
hitp(chirp, M['fob'] + 0.24, -4)
eng = norm_peak(snd(S5 + 'mk1559.mp3'), -3)            # crank, catch (~1.0 s in), settle
put(fade(eng, 0.01, 0.8), M['engine'] - 0.6, -1)
idle = seg(S5 + 'mk1535.mp3', 2.0, 2.0 + (M['music_in'] + 1.2 - 2.4), 0.6, 1.8)
put(idle, 2.4, -9)

# ---------------- counter clicks: every landing is a real mechanical click
BTN = S5 + 'mbutton.mp3'
click = norm_peak(seg(BTN, 0.0, 0.28, 0.001, 0.08), -6)
for c in TL['clicks']:
    g = -6
    if abs(c - land) < 0.05:
        g = 0
    hitp(click, c, g)
# odometer ticks while rolling (one per number change, at most ~22/s, quieter when fast)
tick = norm_peak(seg(BTN, 0.0, 0.06, 0.001, 0.03), -6)
for (t0, dur) in TL['rolls']:
    last_v, last_t = None, -1
    for i in range(int(dur * 600) + 1):
        t = t0 + i / 600
        v = int(math.floor(film5.cval(t) + 1e-6))
        if last_v is not None and v != last_v and t - last_t > 0.045 and t < t0 + dur - 0.06:
            rate = abs(film5.cval(t + 0.01) - film5.cval(t - 0.01)) / 0.02
            put(tick, t, -17 - min(8, rate / 40))
            last_t = t
        last_v = v
# the counter appears alone on black (DAY 112): one click
hitp(click, M['day112'] + 0.2, -8)

# ---------------- Day 112: truck, gravel, the stone
put(seg(S1 + 'car_drive_by.mp3', 0.0, 3.0, 0.4, 0.6), M['d112'] + 0.2, -4)
put(seg(S3 + 'film-special-effects-car-tyre-stones-roll-2-171125.mp3', 0.0, M['cut'] - M['d112'] - 1.2, 0.5, 0.05),
    M['d112'] + 1.2, -3)
put(seg(S3 + 'film-special-effects-gravel-93504.mp3', 1.0, 1.0 + M['cut'] - M['gravel'], 0.2, 0.03), M['gravel'], -8)
ROCK = S3 + 'film-special-effects-single-rock-hit-dirt-2-83898.mp3'
rock = norm_peak(snd(ROCK), -4)
rng = np.random.default_rng(112)
tp = M['d112'] + 1.6
while tp < M['cut'] - 0.45:                      # pebble pings, getting closer
    u = (tp - M['d112']) / (M['cut'] - M['d112'])
    hitp(rock[:int(0.25 * SR)] * (0.4 + 0.6 * rng.random()), tp, -20 + 10 * u)
    tp += 0.5 - 0.32 * u + 0.1 * rng.random()
# the hit: rock + a body thump, peaking on the contact frame, then nothing
t_hit = M['cut'] - 0.10
DOOR = S3 + 'film-special-effects-car-door-close-6929.mp3'
hitp(rock, t_hit, 1)
hitp(norm_peak(snd(DOOR), -3), t_hit + 0.005, -2)
put(seg(S1 + 'car_debris.mp3', 0.0, 0.9, 0.0, 0.3), t_hit - 0.02, -14)
c0 = int((M['cut'] + 0.04) * SR)
c1 = int((M['day112'] + 0.1) * SR)
out[c0 - int(0.04 * SR):c0] *= np.linspace(1, 0, int(0.04 * SR))[:, None]
out[c0:c1] = 0

# after the ~1 s of true silence: only faint rain on the roof while the counter and the lines sit on black
rt = seg(S3 + 'nature-rain-on-a-car-roof-nature-sounds-8448.mp3', 12.0, 12.0 + M['snap'] - M['day112'] + 0.3, 2.0, 0.25)
put(rt, M['day112'], -30)

# ---------------- the snap back to DAY 1: a heavier clunk
hitp(norm_peak(snd(DOOR), -6), M['snap'] + 0.32, -14)

# ---------------- montage beds (quiet, under the strings)
for s in TL['shots']:
    if s['t0'] < M['montage'] or s['t0'] >= land:
        continue
    d = s['t1'] - s['t0']
    if s['src'] == 'mk4331.mp4':
        put(seg(S1 + 'rain_car_glass.mp3', 3.0, 3.0 + d, 0.05, 0.1), s['t0'], -18)
    if s['src'] == 'mk106.mp4':
        put(seg(S3 + 'nature-rain-on-a-car-roof-nature-sounds-8448.mp3', 5.0, 5.0 + d, 0.05, 0.1), s['t0'], -16)
    if s['src'] == 'dirt58111.mp4':
        put(seg(S3 + 'film-special-effects-car-tyre-stones-roll-2-171125.mp3', 1.0, 1.0 + d, 0.05, 0.1), s['t0'], -18)
    if s['src'] == 'mk1919.mp4':
        put(seg(S1 + 'car_drive_by.mp3', 0.4, 0.4 + d, 0.05, 0.15), s['t0'], -18)
    if s['src'] == 'wash30421.mp4':
        put(seg(S3 + 'city-car-wash-recorded-from-inside-the-car-133372.mp3', 60.0, 60.0 + d, 0.05, 0.1), s['t0'], -17)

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
