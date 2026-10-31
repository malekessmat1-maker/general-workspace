# SupaKoto — "The Invisible Armor" score: koto, taiko, shakuhachi + modern low end. Synthesised, no samples. 96 BPM, D miyako-bushi.
exec(open('audio_helpers.py').read())
S = dict(paint=bar(0), road=bar(2), film=bar(4), heal=bar(6), water=bar(8), layers=bar(10), lineup=bar(12), trust=bar(14), end=bar(16))
SCALE = [62, 63, 67, 69, 70, 74, 75, 79, 81, 82, 86]          # D Eb G A Bb (miyako-bushi), two octaves
def koto(m, d=2.2, bend=0.0, bright=1.0):
    x = tt(d); f0 = mtof(m); f = f0 * (1 + bend * np.clip((x - .12) / .15, 0, 1))      # oshi-de: press bend after the pluck
    ph = 2 * np.pi * np.cumsum(f) / SR; s = np.zeros_like(x)
    for k in range(1, 10):
        s += (1 / k ** 1.1) * np.sin(ph * k * (1 + .0008 * k * k)) * np.exp(-x * (1.6 + k * .9 / bright)) * (1 - .8 * (k % 4 == 0))
    s += .25 * bp(noise(d), f0 * 2, min(f0 * 8, 16000)) * np.exp(-x * 60)
    return s * np.minimum(1, x / .002) * .5
def taiko(d=2.0, f0=95, f1=52, hard=1.0):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 12); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 3.2)
    return np.tanh(1.4 * s) + .5 * hard * lp(noise(d), 900) * np.exp(-x * 14) + .15 * hard * bp(noise(d), 1500, 5000) * np.exp(-x * 50)
def shime(d=.2):
    x = tt(d); return (bp(noise(d), 1800, 6000) * np.exp(-x * 45) + .7 * np.sin(2 * np.pi * 420 * x) * np.exp(-x * 30)) * .7
def shaku(m, d, vib=5.2):
    x = tt(d); f = mtof(m) * (1 + .006 * np.sin(2 * np.pi * vib * x) * np.minimum(1, x / .8))
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) + .25 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    breath = bp(noise(d), mtof(m) * .9, mtof(m) * 3.5) * .35
    env = np.minimum(1, x / .35) * np.clip((d - x) / .6, 0, 1)
    return (tone * .6 + breath) * env * (1 + .2 * np.sin(2 * np.pi * .7 * x))
def wood(d=.15): x = tt(d); return bp(noise(d), 600, 2500) * np.exp(-x * 40) + .6 * np.sin(2 * np.pi * 820 * x) * np.exp(-x * 35)
koto_b, drums, bass, fx, ambi, air = Bus(), Bus(), Bus(), Bus(), Bus(), Bus()
# ---------- 0–5: ink ----------
air.add(.3, shaku(74, 4.6), .5)
for tk, m in [(.6, 62), (1.3, 69), (1.9, 67), (2.5, 70), (3.25, 74), (3.6, 75), (3.9, 74)]: koto_b.add(tk, koto(m, 2.4, bend=.03 if m == 75 else 0), .7, pan=-.2 + .1 * (m % 4))
for k in range(16): drums.add(3.6 + k * (1.4 / 16) * (1 - k / 40), taiko(.5, 120, 70, .4) * (.15 + .85 * k / 16), .35, pan=.1)  # roll
fx.add(3.3, whoosh(1.7, 200, 6000, 'rise'), .35)
# ---------- groove from the drop ----------
drums.add(DROP, taiko(3.5, 90, 45, 1.3), 1.1); bass.add(DROP, sub(38, 2.4), .6)
END = S['end']
for n16 in range(int((END - DROP) / (BEAT / 4))):
    t0 = DROP + n16 * BEAT / 4; pos = n16 % 16; barn = n16 // 16
    calm = S['lineup'] <= t0 < S['trust']
    if pos in (0, 10): drums.add(t0, taiko(1.4, 95, 50), .75 if pos == 0 else .5, pan=-.1)
    if pos == 8: drums.add(t0, shime(.25) * 1.3 + wood(.25) * .4, .45, pan=.15)
    if pos in (3, 6, 11, 14) and not calm: drums.add(t0, shime(), .18, pan=.4)
    if pos % 2 == 1: drums.add(t0, hat(), .06, pan=.35)
    if pos in (0, 7, 10): bass.add(t0, sub([38, 38, 34, 36][barn % 4], BEAT * (1.4 if pos == 0 else .8)), .5)
    # koto ostinato on 8ths, a phrase per bar
    if pos % 2 == 0 and t0 >= S['paint'] + BEAT * 4:
        phrase = [0, 3, 2, 4, 3, 5, 4, 2]; m = SCALE[(phrase[(pos // 2) % 8] + barn % 3) % len(SCALE)]
        koto_b.add(t0, koto(m, 1.2, bright=.8), .28, pan=-.35 + .1 * (pos % 8))
for b in range(int((END - DROP) / 2.5)):
    t0 = DROP + b * 2.5; air.add(t0, pad([50, 57, 62, 69], 2.6, .5, .8, 900), .12)
# ---------- scene sound design ----------
for st in list(S.values())[1:]: fx.add(st - .35, whoosh(.7, 300, 5000), .2); drums.add(st, taiko(1.2, 110, 55, .6), .35)
HIT_T = [S['road'] + .35 + i * BEAT * .5 + (BEAT if i > 3 else 0) for i in range(8)]
for i, ht in enumerate(HIT_T):
    x = tt(.4); fx.add(ht, sum(np.sin(2 * np.pi * (3000 + 3500 * rng.random()) * x) * np.exp(-x * (30 + 20 * rng.random())) for _ in range(6)) * .25 + hp(noise(.4), 3000) * np.exp(-x * 60), .45, pan=-.6 + i * .17)
    if i % 3 == 1: fx.add(ht, bp(noise(.35), 2500, 9000) * np.exp(-tt(.35) * 9) * .8, .3)     # scratch
    drums.add(ht, taiko(.6, 140, 70, .5), .3)
x = tt(2.2); fx.add(S['film'] + .4, bp(noise(2.2), 600, 3000) * (.6 + .4 * np.sin(2 * np.pi * 7 * x)) * np.sin(np.pi * x / 2.2) * .5, .35)   # squeegee
fx.add(S['film'] + .4, hp(noise(2.2), 4000) * np.sin(np.pi * x / 2.2) * .25, .3)                                                           # spray
fx.add(S['film'] + .8, koto(86, 2.0), .35); fx.add(S['film'] + .8, koto(81, 2.0), .2)                                                                        # badge sparkle
for k in range(3): fx.add(S['heal'] + .15 + k * .12, bp(noise(.4), 2000, 8000) * np.exp(-tt(.4) * 6) * .6, .25)                       # keys scratching
y = tt(2.0); fx.add(S['heal'] + 1.4, sum(np.sin(2 * np.pi * mtof(m) * y) * np.exp(-(y - .25 * i) ** 2 * 6) for i, m in enumerate([86, 82, 81, 79, 75, 74, 70])) * .25, .4)  # healing shimmer
for i in range(24): fx.add(S['water'] + rng.random() * 1.4, blip(900 + rng.random() * 1400, .12, 28) * .7, .22, pan=rng.uniform(-.7, .7))  # drops
fx.add(S['water'] + 2.2, whoosh(1.5, 3000, 600), .2)
for i in range(4): fx.add(S['layers'] + .9 + i * .18, wood(.3) + blip(mtof(62 + i * 5), .3, 12) * .5, .35)
fx.add(S['layers'] + .3, whoosh(1.6, 150, 1500, 'rise'), .3)
for i in range(6): koto_b.add(S['lineup'] + .55 + i * BEAT * .5, sum(koto(SCALE[(i + j) % 6] , 1.0) for j in (0, 2, 4)) * .5, .4, pan=-.4 + .16 * i)  # strums per card
for i in range(3): drums.add(S['trust'] + .7 + i * BEAT, taiko(1.6, 100, 48, 1.1), .7)
# ---------- end: hanko stamp + koto cadence ----------
fx.add(S['end'] + .2, whoosh(.35, 5000, 400, 'rise'), .35)
drums.add(S['end'] + .55, taiko(3.5, 85, 40, 1.4), 1.0); fx.add(S['end'] + .55, wood(.3) * 1.5, .6); bass.add(S['end'] + .55, sub(38, 3.0), .55)
for i, m in enumerate([62, 67, 69, 74, 75, 74]): koto_b.add(S['end'] + 1.0 + i * .14 + (.3 if i == 5 else 0), koto(m, 4.0, bend=.04 if m == 75 else 0), .45)
air.add(S['end'] + 1.4, shaku(69, 5.5), .45)
air.add(S['end'] + .6, pad([38, 45, 50, 57], 6.5, 1.0, 3.0, 800), .3)
# ---------- mix ----------
def verb(L, R, secs, mix):
    ir = noise(secs) * np.exp(-tt(secs) * (6.9 / secs)); ir = lp(ir, 7000); ir /= np.sqrt((ir ** 2).sum()); ir2 = np.roll(ir, 211)
    return L + mix * fftconvolve(L, ir)[:N], R + mix * fftconvolve(R, ir2)[:N]
kL, kR = verb(koto_b.L, koto_b.R, 2.8, .4); dL, dR = verb(drums.L, drums.R, 2.2, .3); aL, aR = verb(air.L, air.R, 3.5, .5); fL, fR = verb(fx.L, fx.R, 1.5, .2)
L = kL * .9 + dL + bass.L * .8 + aL * .8 + fL; R = kR * .9 + dR + bass.R * .8 + aR * .8 + fR
L = lp(L, 13000); R = lp(R, 13000)
L = np.tanh(L / np.max(np.abs(L)) * 1.5); R = np.tanh(R / np.max(np.abs(R)) * 1.5)
fo = np.clip((DUR - np.arange(N) / SR) / 1.5, 0, 1); L *= fo; R *= fo
pcm = (np.stack([L, R], 1) * .9 * 32767).astype(np.int16)
w = wave.open('build/audio_raw.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('ok')
