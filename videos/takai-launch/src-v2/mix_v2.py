"""TAKAI v2 audio: edited music + real-recording SFX (Mixkit), -14 LUFS integrated, true peak <= -1 dBTP.
python3 mix_v2.py out.wav   (see notes/v2_music_map.md)"""
import sys, subprocess, wave
import numpy as np
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
import scipy.signal as ss

SR = 48000
END = 58.8
WORK = '/home/user/tools/takai-work'
MUSIC = WORK + '/v2/music/orchestral-epic-japanese-trailer-orchestral-with-shakuhachi-and-vocal-618593.mp3'
SFX = WORK + '/sfx/'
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


# ---------------- music edit: four segments, splices on bar lines / transients
m = load(MUSIC)
EDL = [  # src_in, src_out, dst, fade_in, fade_out, gain
    (4.2, 15.4, 0.00, 0.8, 0.35, 0.0),      # intro: first accent src 6.07 -> T 1.87
    (92.9, 107.65, 11.20, 0.30, 0.012, 0.0),  # build -> hits T 11.35/13.57/17.35/21.85, swell to 25.95
    (107.85, 126.25, 26.75, 0.15, 0.02, 0.0),  # (1.0 s of silence) downbeat src 108.05 -> T 26.95 = CG contact
    (126.25, 126.25, 0, 0, 0, 0),
    (151.29, 165.0, 45.15, 0.02, 1.6, 0.0),   # last bars, drop, final hit src 159.04 -> T 52.90
]
for a, b, d, fi, fo, g in EDL:
    if b <= a: continue
    seg = fade(m[int(a * SR):int(b * SR)].copy(), fi, fo)
    put(seg, d, g)

# ---------------- SFX (real recordings, Mixkit Free License)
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


# I. restraint
hit('tunnel_reverb_woosh', 0.2, -26, align='start', fi=0.8, fo=1.0)
bed('heavy_rain_drops', 9.4, 25.9, -24, fi=0.8, fo=0.25)
# II. threat
hit('cine_whoosh_fast', 11.35, -15)
hit('car_drive_by', 13.75, -15)
hit('speeding_swoosh', 17.35, -15)
hit('cine_whoosh_fast', 19.05, -17)
hit('speeding_swoosh', 20.55, -16)
hit('rain_car_glass', 21.85, -18, align='start', dur=3.5, fo=1.0)
# the silence before contact: only a faint low drift as the stone travels
hit('energy_flow', 25.6, -30, align='start', dur=1.35, fi=0.3, fo=0.2)
# III. contact (CG frame 45 on the downbeat T 26.95)
hit('big_cine_impact', 26.95, -5)
hit('drum_deep_impact', 26.95, -8)
hit('car_debris', 26.98, -12, dur=2.2, fo=0.8)
hit('sparkle_whoosh', 27.10, -15)
# IV. self-healing: the heat front
bed('energy_flow', 29.4, 33.7, -21, fi=0.6, fo=0.8)
hit('fire_woosh', 30.6, -19)
# V. craft
bed('big_fire', 33.78, 35.1, -18, fi=0.05, fo=0.5)
hit('metallic_sword_strike', 36.10, -17)
# VI. city
bed('city_night', 40.6, 49.9, -27, fi=0.4, fo=1.2)
# VII. the house: rims ignite in silence, sweep crosses on the final hit
hit('sparkle_whoosh', 51.9, -22)
hit('tunnel_reverb_woosh', 52.90, -16)
hit('trailer_epic_impact', 52.90, -7)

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
    if true_peak(out) <= -1.0: break
    out = limiter(out, -1.4 - 0.3 * it); norm()
L = meter.integrated_loudness(out.astype(np.float64)); tp = true_peak(out)
print(f'integrated {L:.2f} LUFS, true peak {tp:.2f} dBTP')
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
