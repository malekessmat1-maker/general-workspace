"""npm run sfx — synthesise every sound effect, the sonic logo and the music cues from scratch (numpy).
100% original: no samples, no libraries, no AI. Output: public/sfx/*.wav and public/music/*.wav (48 kHz, 16-bit stereo).
Deterministic (seeded) so re-runs are identical.
"""
import os, wave
import numpy as np

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SFX = os.path.join(ROOT, 'public/sfx'); MUS = os.path.join(ROOT, 'public/music')
rng = np.random.default_rng(2026)


def t(d): return np.arange(int(SR * d)) / SR
def env_exp(d, k): return np.exp(-t(d) * k)
def noise(d): return rng.standard_normal(int(SR * d))


def lp_slow(x, fc):  # one-pole low-pass (run twice for 12 dB/oct)
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for _ in range(2):
        out = np.empty_like(x); s = 0.0
        for i in range(len(x)):
            s = (1 - a) * x[i] + a * s; out[i] = s
        x = out
    return x


def lp_fast(x, fc):
    # FFT brick-ish low-pass with smooth roll-off (fast for long signals)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(X, len(x))


def hp_fast(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** 4)
    return np.fft.irfft(X, len(x))


def bp_fast(x, lo, hi): return hp_fast(lp_fast(x, hi), lo)


def reverb(x, size=2.0, mix=0.3, damp=3000):
    ir = noise(size) * np.exp(-t(size) * (6.9 / size)); ir = lp_fast(ir, damp); ir /= np.abs(ir).sum() ** 0.5 * 4
    wet = np.convolve(x, ir)[: len(x) + int(SR * size)]
    dry = np.concatenate([x, np.zeros(len(wet) - len(x))])
    return dry * (1 - mix) + wet * mix * 6


def fit(x, d):
    n = int(SR * d)
    return x[:n] if len(x) >= n else np.concatenate([x, np.zeros(n - len(x))])


def norm(x, peak=0.89):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def save(path, x, stereo_width=0.0, peak=0.89):
    x = norm(np.nan_to_num(x), peak)
    if x.ndim == 1:
        if stereo_width:
            d = int(SR * 0.011); r = np.concatenate([np.zeros(d), x[:-d]])
            st = np.stack([x, x * (1 - stereo_width) + r * stereo_width], 1)
        else:
            st = np.stack([x, x], 1)
    else:
        st = x
    st = np.clip(st, -1, 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype('<i2').tobytes())


# ───────────────────────── sound effects ─────────────────────────
def hum(d=8):
    x = sum(np.sin(2 * np.pi * 50 * k * t(d)) / k ** 1.3 for k in range(1, 9))
    x *= 0.8 + 0.2 * np.sin(2 * np.pi * 0.3 * t(d))
    crackle = (rng.random(len(x)) > 0.9993) * rng.standard_normal(len(x)) * 3
    return lp_fast(x * 0.4 + lp_fast(crackle, 4000), 2500)


def click(bright=1.0):
    d = 0.06; x = noise(d) * env_exp(d, 260); x = hp_fast(x, 1500 * bright)
    x += np.sin(2 * np.pi * 2400 * t(d)) * env_exp(d, 400) * 0.6
    return reverb(x, 0.4, 0.15)


def heartbeat():
    def thump(f0=52, d=0.35):
        tt = t(d); f = f0 * (1 + 0.6 * np.exp(-tt * 30))
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, 11) + lp_fast(noise(d) * env_exp(d, 60), 200) * 0.6
    x = np.zeros(int(SR * 1.0)); a = thump(); b = thump(46, 0.4) * 0.75
    x[: len(a)] += a; s = int(SR * 0.22); x[s: s + len(b)] += b
    return reverb(x, 1.2, 0.12, 900)


def reverse_swell(d=1.6):
    x = bp_fast(noise(d), 300, 6000) * np.linspace(0, 1, int(SR * d)) ** 3
    x += np.sin(2 * np.pi * 110 * t(d)) * np.linspace(0, 1, int(SR * d)) ** 4 * 0.5
    return x


def whoosh(d=1.2, up=True):
    n = int(SR * d); x = noise(d); out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        p = i / n; fc = 300 + (6000 if up else 2500) * (p if up else 1 - p) ** 2
        out[i: i + seg] = lp_fast(x[i: i + seg], fc)
    e = np.sin(np.pi * np.linspace(0, 1, n)) ** (1.5 if up else 0.8)
    if up: e = np.linspace(0, 1, n) ** 2.2
    return out * e


def sub_drop(d=3.5):
    tt = t(d); f = 70 * np.exp(-tt * 0.9) + 26
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, 1.1)
    x += lp_fast(noise(d) * env_exp(d, 9), 400) * 0.9  # impact body
    return reverb(x, 2.5, 0.25, 1200)


def projector(d=12):
    tt = t(d); x = np.zeros(len(tt))
    period = int(SR / 24)  # 24 fps shutter clatter
    for i in range(0, len(tt), period):
        c = bp_fast(noise(0.012), 800, 5000) * env_exp(0.012, 300) * (0.7 + 0.3 * rng.random())
        x[i: i + len(c)] += c[: len(x) - i]
    x += np.sin(2 * np.pi * 118 * tt) * 0.06 + np.sin(2 * np.pi * 236 * tt) * 0.03  # motor
    x += lp_fast(noise(d), 300) * 0.25
    return x


def keystrike():
    d = 0.25
    x = hp_fast(noise(d) * env_exp(d, 140), 900) * 0.8
    x += lp_fast(noise(d) * env_exp(d, 35), 260) * 1.2  # carriage thunk
    x += np.sin(2 * np.pi * 1900 * t(d)) * env_exp(d, 90) * 0.15
    return reverb(x, 0.6, 0.15)


def ball_impact(hard=1.0):
    d = 0.5
    x = bp_fast(noise(d) * env_exp(d, 70), 600, 4500) * 1.2
    x += np.sin(2 * np.pi * 150 * t(d)) * env_exp(d, 40) * 0.8 * hard
    x += np.sin(2 * np.pi * 820 * t(d)) * env_exp(d, 55) * 0.4
    return reverb(x, 1.6, 0.22 if hard > 0.8 else 0.35, 3500)


def room_tone(d=20): return lp_fast(noise(d), 500) * 0.4 + lp_fast(noise(d), 120) * 0.6


def clock_tick(d=8):
    x = np.zeros(int(SR * d)); c = hp_fast(noise(0.03) * env_exp(0.03, 300), 2500)
    for k in range(int(d)):
        s = int(SR * k); x[s: s + len(c)] += c * (1 if k % 2 else 0.8)
    return reverb(x, 0.8, 0.2)


def fan_hum(d=12):
    tt = t(d)
    return lp_fast(noise(d), 700) * 0.5 + np.sin(2 * np.pi * 96 * tt) * 0.08 + np.sin(2 * np.pi * 192 * tt) * 0.03


def footsteps_clay(d=6, bpm=110):
    x = np.zeros(int(SR * d)); step = 60 / bpm
    for k in range(int(d / step)):
        c = bp_fast(noise(0.18) * env_exp(0.18, 25), 200, 3000) * (0.7 + 0.3 * rng.random())
        s = int(SR * k * step); x[s: s + len(c)] += c[: len(x) - s]
    return x


def treadmill(d=8, bpm=164):
    tt = t(d); x = np.sin(2 * np.pi * 70 * tt) * 0.15 + lp_fast(noise(d), 900) * 0.25
    step = 60 / bpm
    for k in range(int(d / step)):
        c = lp_fast(noise(0.12) * env_exp(0.12, 40), 600) * 1.4
        s = int(SR * k * step); x[s: s + len(c)] += c[: len(x) - s]
    return x


def keyboard(d=6, bpm=164):
    x = np.zeros(int(SR * d)); step = 60 / bpm
    for k in range(int(d / step)):
        c = bp_fast(noise(0.05) * env_exp(0.05, 160), 1200, 7000) + lp_fast(noise(0.05) * env_exp(0.05, 90), 400) * 0.5
        s = int(SR * (k * step + rng.normal(0, 0.006))); s = max(0, s); x[s: s + len(c)] += c[: len(x) - s]
    return reverb(x, 0.5, 0.12)


def applause(d=8):
    x = np.zeros(int(SR * d))
    for _ in range(int(d * 90)):
        c = bp_fast(noise(0.03) * env_exp(0.03, 200), 900, 5000) * rng.random()
        s = rng.integers(0, len(x) - len(c)); x[s: s + len(c)] += c
    x *= np.minimum(1, t(d) / 1.0)  # fade in over 1 s
    return reverb(x, 1.8, 0.4)


def paper(d=1.5):
    x = bp_fast(noise(d), 1500, 9000) * (np.abs(lp_fast(noise(d), 12)) * 6) * np.sin(np.pi * np.linspace(0, 1, int(SR * d)))
    return x


def pen(d=2.5):
    x = bp_fast(noise(d), 2500, 8000) * (0.3 + np.abs(np.sin(2 * np.pi * 3.1 * t(d))) * (lp_fast(noise(d), 6) > -0.02))
    return x * 0.6


def window_close():
    c = click(0.6); body = lp_fast(noise(0.2) * env_exp(0.2, 30), 500)
    return c + fit(body, len(c) / SR) * 0.5


def shatter(d=2.5):
    x = np.zeros(int(SR * d))
    for _ in range(140):
        f = rng.uniform(2500, 9500); dd = rng.uniform(0.05, 0.5)
        c = np.sin(2 * np.pi * f * t(dd)) * env_exp(dd, rng.uniform(8, 30)) * rng.random()
        s = int(rng.exponential(0.25) * SR); s = min(s, len(x) - len(c) - 1); x[s: s + len(c)] += c
    x += hp_fast(noise(d), 3000) * env_exp(d, 6) * 1.5
    x += lp_fast(noise(d), 200) * env_exp(d, 12) * 2
    return reverb(x, 2.0, 0.3, 6000)


def shockwave(d=1.5):
    tt = t(d); f = 180 * np.exp(-tt * 3) + 40
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, 3) + bp_fast(noise(d), 200, 2500) * env_exp(d, 7) * 0.7


def sonic_logo():
    """Ball strike + mouse click + low sub swell → resolves to one clean tone (A2+A3, fading to a pure A3)."""
    d = 3.2; n = int(SR * d); x = np.zeros(n)
    b = ball_impact(1.0); x[: len(b)] += b * 0.9
    c = click(1.2); s = int(SR * 0.16); x[s: s + len(c)] += c * 0.8
    tt = t(d)
    swell = np.sin(2 * np.pi * 36 * tt) * np.clip((tt - 0.1) / 0.9, 0, 1) ** 2 * np.exp(-np.clip(tt - 1.0, 0, None) * 2.2)
    tone_env = np.clip((tt - 0.55) / 0.35, 0, 1) * np.exp(-np.clip(tt - 0.9, 0, None) * 1.1)
    tone = (np.sin(2 * np.pi * 220 * tt) + 0.35 * np.sin(2 * np.pi * 440 * tt) * np.exp(-tt * 1.5) + 0.12 * np.sin(2 * np.pi * 660 * tt) * np.exp(-tt * 3)) * tone_env
    x += swell * 0.9 + tone * 0.55
    return reverb(x, 3.0, 0.3, 4000)


# ───────────────────────── music (original, composed in code) ─────────────────────────
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)


def piano(m, d=4.0, vel=0.8):
    f = NOTE(m); tt = t(d)
    x = sum((0.6 ** (k - 1)) * np.sin(2 * np.pi * f * k * tt * (1 + 0.0004 * k * k)) * np.exp(-tt * (1.2 + k * 0.9)) for k in range(1, 8))
    x += noise(d) * np.exp(-tt * 120) * 0.02  # hammer
    return x * vel * np.minimum(1, tt / 0.004)


def pad(ms, d, cutoff=900, det=0.004):
    tt = t(d); x = np.zeros(len(tt))
    for m in ms:
        for dv in (-det, 0, det):
            ph = 2 * np.pi * NOTE(m) * (1 + dv) * tt
            x += (2 * ((ph / (2 * np.pi)) % 1) - 1) * 0.3
    x = lp_fast(x, cutoff)
    a = np.minimum(1, tt / 1.5) * np.minimum(1, (d - tt) / 1.5)
    return x * a


def place(buf, x, at, gain=1.0):
    s = int(SR * at)
    if s >= len(buf): return
    e = min(len(buf), s + len(x)); buf[s:e] += x[: e - s] * gain


def music_act2(d=22):
    """Soft, faded-warm piano: D major, sparse."""
    buf = np.zeros(int(SR * d)); seq = [(0, 62), (2.5, 66), (5, 69), (7.5, 74), (10, 71), (12.5, 69), (15, 66), (17.5, 62)]
    for at, m in seq: place(buf, piano(m, 5, 0.55), at); place(buf, piano(m - 12, 5, 0.3), at)
    buf += pad([50, 57, 62], d, 600) * 0.12
    return reverb(buf, 3.5, 0.35, 3000)


def music_build(d=30, bpm=82):
    """Act 3 → 4: a pulse that slowly builds (Bm – G – D – A), low strings + pulse + soft kick."""
    buf = np.zeros(int(SR * d)); beat = 60 / bpm; bar = beat * 4
    chords = [[47, 54, 59, 62], [43, 50, 55, 59], [50, 57, 62, 66], [45, 52, 57, 61]]
    nb = int(d / bar) + 1
    for b in range(nb):
        c = chords[b % 4]; g = min(1, 0.25 + b / nb)
        place(buf, pad(c, bar + 1.5, 500 + 1600 * b / nb) * 0.25 * g, b * bar)
        for k in range(8):  # eighth-note pulse on the root, two octaves up
            place(buf, piano(c[0] + 24, 0.5, 0.18 * g), b * bar + k * beat / 2)
        if b >= nb // 3:
            for k in range(4):
                tt = t(0.4); kick = np.sin(2 * np.pi * np.cumsum(55 * (1 + 2 * np.exp(-tt * 40))) / SR) * np.exp(-tt * 9)
                place(buf, kick * 0.5 * g, b * bar + k * beat)
    return reverb(buf, 2.5, 0.25, 4000)


def music_act6(d=26):
    """Dark, cool, intimate: a single held low drone with a far-away piano note."""
    buf = pad([38, 45], d, 300, 0.002) * 0.3
    for at in (3, 11, 19): place(buf, piano(69, 6, 0.18), at)
    return reverb(buf, 4.0, 0.4, 2000)


def music_act7(d=32, bpm=96):
    """The drop: powerful but controlled. D minor → Bb → F → C, kick/snare-ish, rising pad, peak then cut."""
    buf = np.zeros(int(SR * d)); beat = 60 / bpm; bar = beat * 4
    chords = [[50, 57, 62, 65], [46, 53, 58, 62], [41, 48, 53, 57], [48, 55, 60, 64]]
    nb = int(d / bar) + 1
    for b in range(nb):
        c = chords[b % 4]; g = 0.6 + 0.4 * b / nb
        place(buf, pad([m + 12 for m in c], bar + 1, 1200 + 2500 * b / nb) * 0.22 * g, b * bar)
        place(buf, pad([c[0] - 12], bar + 0.5, 180) * 0.6, b * bar)
        for k in range(4):
            tt = t(0.5); kick = np.sin(2 * np.pi * np.cumsum(50 * (1 + 2.5 * np.exp(-tt * 35))) / SR) * np.exp(-tt * 7)
            place(buf, kick * 0.8, b * bar + k * beat)
            if k % 2 == 1:
                sn = bp_fast(noise(0.3), 300, 6000) * env_exp(0.3, 18) * 0.35
                place(buf, sn, b * bar + k * beat)
        for k in range(8):
            place(buf, piano(c[2] + 12 + (k % 3) * 3, 0.6, 0.15 * g), b * bar + k * beat / 2)
    return reverb(buf, 2.2, 0.22, 5000)


def main():
    os.makedirs(SFX, exist_ok=True); os.makedirs(MUS, exist_ok=True)
    fx = {
        'hum': hum(), 'click': click(), 'click_soft': click(0.6), 'heartbeat': heartbeat(), 'reverse_swell': reverse_swell(),
        'whoosh_rise': whoosh(1.2, True), 'whoosh': whoosh(0.8, False), 'sub_drop': sub_drop(), 'projector': projector(),
        'keystrike': keystrike(), 'ball_impact': ball_impact(1.0), 'ball_bounce': ball_impact(0.5), 'room_tone': room_tone(),
        'clock_tick': clock_tick(), 'fan_hum': fan_hum(), 'footsteps_clay': footsteps_clay(), 'treadmill': treadmill(),
        'keyboard': keyboard(), 'applause': applause(), 'paper': paper(), 'pen': pen(), 'window_close': window_close(),
        'shatter': shatter(), 'shockwave': shockwave(), 'sonic_logo': sonic_logo(),
    }
    for k, v in fx.items():
        save(os.path.join(SFX, k + '.wav'), v, 0.3); print('sfx', k, round(len(v) / SR, 2), 's')
    for k, fn in {'act2_piano': music_act2, 'build': music_build, 'act6_drone': music_act6, 'act7_drop': music_act7}.items():
        save(os.path.join(MUS, k + '.wav'), fn(), 0.6, 0.8); print('music', k)


if __name__ == '__main__':
    main()
