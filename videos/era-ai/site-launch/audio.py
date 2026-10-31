# "The studio is live" — lofi house score + sound design, as stems for Epoch. 120 BPM, D minor.
exec(open('audio_helpers.py').read())
import soundfile as sf
SB = [0, 3, 8, 13, 20, 25.5, 29.5, 33.5, 36, 40]
music, drums, fx = Bus(), Bus(), Bus()
# intro: typing the URL, a soft riser into "is live."
for k in range(22): fx.add(.25 + k * 1.1 / 22 + rng.random() * .015, click(.012), .55, pan=-.15)
fx.add(.4, riser(1.1, 200, 1800), .3); music.add(1.45, pad([62, 65, 69, 74], 1.6, .05, 1.2, 2800), .35)
fx.add(1.45, impact(2.0, 80, 30), .6); music.add(1.45, rhodes([62, 65, 69, 72, 76], 1.6), .55)
# groove 3 → 36
G0, G1 = 3.0, 36.0
for n16 in range(int((G1 - G0) / (BEAT / 4))):
    t0 = G0 + n16 * BEAT / 4 + (.028 if n16 % 2 else 0); pos = n16 % 16; b = n16 // 16; ch = b % 4
    if pos % 4 == 0: drums.add(t0, kick(), 1.0)
    if pos in (4, 12): drums.add(t0, rim(), .45, pan=.12)
    drums.add(t0, hat(), (.12 if pos % 2 else .07), pan=.3)
    if pos % 8 == 6: drums.add(t0, hat(o=True), .08, pan=-.25)
    if pos in (2, 6, 10, 14): music.add(t0, sub(ROOT[ch], BEAT * .8), .5)
    if pos == 15: music.add(t0, sub(ROOT[ch] + 7, BEAT * .2), .3)
    if pos % 2 == 0 and b >= 2: music.add(t0, pluck(CH[ch][[0, 2, 4, 1, 3, 2, 4, 0][pos % 8]] + 12, .45, 1700 + 500 * (pos % 3)), .1, pan=[-.4, .4][(pos // 2) % 2])
for b in range(int((G1 - G0) / 2)):
    t0 = G0 + 2 * b; ch = b % 4; music.add(t0, rhodes(CH[ch], 1.8), .5); music.add(t0 + 1.25, rhodes(CH[ch][1:], .7), .3); music.add(t0, pad(CH[ch], 2.05, .4, .6, 1000), .16)
# a whoosh into every screen
for st in SB[1:-1]: fx.add(st - .3, whoosh(.6, 400, 6000), .3); fx.add(st, impact(.8, 110, 45) * .5, .25)
for k in range(40): fx.add(8.6 + k * 3.4 / 40 + rng.random() * .02, click(.012), .3)              # prompt typing
for i, tb in enumerate([20.15, 21.7, 23.25]):                                                          # counters
    for j in range(12): fx.add(tb + j * .07, click(.008) * 1.4, .28)
    fx.add(tb + .9, blip(mtof(74 + [0, 3, 7][i]), .3, 10), .3)
fx.add(27.2, blip(1568, .4, 8), .25)                                                                    # style test button
for i in range(5): fx.add(31.1 + i * .18, blip(mtof(69 + i * 2), .2, 20), .2)                          # tech chips
# end: logo + button
fx.add(SB[8] - .3, whoosh(.6, 9000, 300, 'rise'), .5); fx.add(SB[8] + .05, impact(3.0, 60, 24), .6)
for m in (50, 57, 62, 65, 69): music.add(SB[8] + .05, piano(m, 4.0), .32 if m > 55 else .45)
music.add(SB[8] + .05, pad([38, 45, 50, 57, 62], 4.0, .8, 2.0, 1100), .35); fx.add(SB[8] + 1.2, blip(1318, .5, 8), .25)
# mix → stems
def verb(L, R, secs, mix):
    ir = noise(secs) * np.exp(-tt(secs) * (6.9 / secs)); ir = lp(ir, 7000); ir /= np.sqrt((ir ** 2).sum()); ir2 = np.roll(ir, 211)
    return L + mix * fftconvolve(L, ir)[:N], R + mix * fftconvolve(R, ir2)[:N]
kenv = np.ones(N)
for n in range(int((G1 - G0) / BEAT)):
    i = int((G0 + n * BEAT) * SR); e = 1 - .65 * np.exp(-tt(BEAT) * 14); kenv[i:i + len(e)] = e[:N - i]
mL, mR = verb(music.L, music.R, 2.6, .35); dL, dR = verb(drums.L, drums.R, .9, .08); fL, fR = verb(fx.L, fx.R, 1.6, .2)
ML = lp(mL * kenv + dL, 11000); MR = lp(mR * kenv + dR, 11000)
pk = max(np.abs(ML).max(), np.abs(fL).max())
fo = np.clip((DUR - np.arange(N) / SR) / 1.2, 0, 1)
sf.write('build/stem_music.wav', np.stack([ML, MR], 1) * fo[:, None] / pk * .8, SR, subtype='PCM_24')
sf.write('build/stem_fx.wav', np.stack([fL, fR], 1) * fo[:, None] / pk * .8, SR, subtype='PCM_24'); print('ok')
