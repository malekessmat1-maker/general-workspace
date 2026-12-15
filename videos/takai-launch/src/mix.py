"""Audio mix: edited music + real-recording SFX (Mixkit), normalised to -14 LUFS integrated, true peak <= -1 dBTP.
Usage: python3 mix.py out.wav"""
import sys, subprocess
import numpy as np
import pyloudnorm as pyln
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from common import WORK
import timeline as TL

SR = 48000
MUSIC = WORK + '/music/percussion-bamboo-forest-taiko-drums-trailer-572681.mp3'
SFX = WORK + '/sfx/'
N = int(TL.END * SR)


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


out = np.zeros((N, 2), np.float32)


def put(x, t, gain_db=0.0):
    s = int(round(t * SR))
    if s < 0: x = x[-s:]; s = 0
    e = min(N, s + len(x))
    if e > s: out[s:e] += x[:e - s] * db(gain_db)


# ---------------- music edit (cuts on transients; see notes/music_map.md)
m = load(MUSIC)
for src0, src1, dst, fi, fo in [(0.0, 24.0, 0.0, 0.0, 0.25), (25.5, 41.09, 24.0, 0.01, 0.012), (85.55, 104.6, 39.59, 0.004, 1.2)]:
    seg = fade(m[int(src0 * SR):int(src1 * SR)].copy(), fi, fo)
    put(seg, dst, 0.0)

# ---------------- SFX
_c = {}
def sfx(name):
    if name not in _c: _c[name] = load(SFX + name + '.mp3')
    return _c[name].copy()


def env_peak(x):
    e = np.abs(x).max(1)
    k = int(0.01 * SR); e = np.convolve(e, np.ones(k) / k, 'same')
    return np.argmax(e) / SR


def hit(name, t, g, align='peak', dur=None, fi=0.0, fo=0.15):
    """place a sound so its loudest moment (or start / end) lands on t"""
    x = sfx(name)
    if dur: x = x[:int(dur * SR)]
    x = fade(x, fi, fo)
    off = {'peak': env_peak(x), 'start': 0.0, 'end': len(x) / SR}[align]
    put(x, t - off, g)


def bed(name, t0, t1, g, ss=0.0, fi=0.6, fo=0.8):
    x = sfx(name)[int(ss * SR):int((ss + t1 - t0) * SR)]
    put(fade(x, fi, fo), t0, g)


# act 1: the road
hit('tunnel_reverb_woosh', 0.0, -10, align='start', fi=0.4, fo=1.0)
hit('car_drive_by', 1.4, -14)
bed('heavy_rain_drops', 2.1, 8.8, -20, fi=0.3, fo=0.4)
hit('cine_whoosh_fast', 2.22, -9)
hit('car_debris', 3.32, -11, dur=1.6, fo=0.5)
bed('rain_car_glass', 5.4, 7.7, -16, ss=3.0, fi=0.1, fo=0.3)
hit('speeding_swoosh', 7.67, -14, dur=1.2)
# act 2: craft
hit('fire_woosh', 8.76, -7)
bed('big_fire', 8.8, 10.5, -15, fi=0.05, fo=0.3)
hit('sword_blade_swish', 10.41, -9)
hit('metallic_sword_strike', 10.9, -12)
hit('whoosh_deep_impact', 12.03, -12)
hit('fast_sword_whoosh', 16.39, -9)
hit('cine_whoosh_fast', 19.68, -18)
# the stop and the drop into act 4
hit('trailer_riser', 23.95, -14, align='end', fi=0.2, fo=0.02)
hit('trailer_whoosh_impact', 24.0, -9, fo=1.0)
hit('speeding_swoosh', 25.54, -14, dur=1.2)
hit('impact_intro', 30.18, -14, dur=2.0, fo=0.8)
hit('cine_whoosh_fast', 31.67, -11)
bed('city_night', 33.1, 43.8, -22, ss=10.0, fi=0.3, fo=1.5)
hit('sparkle_whoosh', 39.59, -13)
# finale: a protective film is laid over Tokyo, water beads, squeegee, the wordmark ignites
bed('heavy_rain_drops', 43.7, 50.9, -21, fi=1.2, fo=0.8)
hit('tunnel_reverb_woosh', 44.3, -13, align='start', fi=0.2, fo=1.5)
hit('speeding_swoosh', 49.9, -15, dur=1.6, fo=0.6)
hit('sparkle_whoosh', 50.85, -12, align='start')
hit('trailer_riser', 52.15, -12, align='end', fi=0.3, fo=0.02)
hit('metallic_sword_strike', 51.95, -14)
hit('big_cine_impact', 52.21, -7, fo=2.5)
hit('drum_deep_impact', 52.21, -10, fo=2.0)
bed('city_night', 53.0, TL.END - 0.2, -24, ss=40.0, fi=1.5, fo=1.5)

# fade tail to silence with the picture
tail = int(0.7 * SR)
out[N - tail:] *= np.linspace(1, 0, tail)[:, None] ** 2

# ---------------- loudness: -14 LUFS integrated, then true-peak limit to -1 dBTP (4x oversampled check)
meter = pyln.Meter(SR)
L = meter.integrated_loudness(out.astype(np.float64))
out *= db(-14.0 - L)


def true_peak(x):
    import scipy.signal as ss
    up = ss.resample_poly(x, 4, 1, axis=0)
    return 20 * np.log10(np.abs(up).max() + 1e-12)


def limiter(x, ceiling_db=-1.3, look=0.005, rel=0.08):
    c = db(ceiling_db)
    a = np.abs(x).max(1)
    need = np.minimum(1.0, c / np.maximum(a, 1e-9))
    la = int(look * SR)
    # look-ahead: min over window
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(need, size=2 * la + 1)
    # release smoothing (attack instant)
    r = np.exp(-1 / (rel * SR)); sm = np.empty_like(g); cur = 1.0
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * r
        sm[i] = cur
    return x * sm[:, None]


for it in range(4):
    tp = true_peak(out)
    if tp <= -1.0: break
    out = limiter(out, ceiling_db=-1.3 - 0.3 * it)
    L = meter.integrated_loudness(out.astype(np.float64))
    out *= db(-14.0 - L)
L = meter.integrated_loudness(out.astype(np.float64)); tp = true_peak(out)
print(f'integrated {L:.2f} LUFS, true peak {tp:.2f} dBTP')
import wave
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
