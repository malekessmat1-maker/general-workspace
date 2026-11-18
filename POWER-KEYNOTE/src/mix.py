#!/usr/bin/env python3
"""ATTENTION PRO soundtrack -> /dev/shm/keynote/mix.wav
Voice-over: the client's recorded VO, cut in its own silences into phrases and re-timed onto the music grid (cues.py). Music: music_keynote.mp3, film time == file time
until the cut to black at 38.0; the kickless build (file 46.0) returns on the wipe and its final hit lands on the end card. Music is side-chained under the voice
(>= 10 dB margin while speaking, measured below). Effects come only from the recorded library (trimmed, pitched, filtered): no synthesis.
No applause and no crowd murmur: the library has nothing crowd-like (subway_ambience is a low rumble, channel_surfing is static); the room is room tone plus that rumble, low."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
from scipy.ndimage import uniform_filter1d
C = json.load(open(CUES)); WD = C['words']; wt = lambda i: WD[i]['t']; TA = np.arange(int(D * SR)) / SR
rms = lambda a: 20 * np.log10(np.sqrt((a ** 2).mean()) + 1e-12)
def S(n, pk=-6.0):                                         # library effect, peak-normalised so the gains below are comparable
    a = load(f'{SFX}/{n}.mp3'); return a * db(pk) / (np.abs(a).max() + 1e-9)
def peak_at(a): e = uniform_filter1d(np.abs(a).max(1), int(.02 * SR)); return np.argmax(e) / SR
# ---- voice
vo = filt(load(VO), 'high', 70); V = Bus(D); speech = np.zeros(int(D * SR))
for s in C['segs']: V.put(fade(cut(vo, s['a'], s['b']), .012, .04), s['a'] + s['off'])
for w in WD: speech[int((w['t'] - .03) * SR):int((w['e'] + .08) * SR)] = 1
act = speech > 0; V.x *= db(-20 - rms(V.x[act]))            # voice: -20 dBFS RMS while speaking (before mastering)
# ---- music
mu = load(MUSIC); M = Bus(D)
a = cut(mu, 0, T_BLACK + .30); n = int(.34 * SR); a[-n:] *= (np.linspace(1, 0, n) ** 2)[:, None]; M.put(a, 0)
b = cut(mu, MUS_BUILD, MUS_BUILD + (D - T_WIPE) + .1); M.put(fade(b, .12, .5)[:int((D - T_WIPE) * SR)], T_WIPE)
env = uniform_filter1d(uniform_filter1d(np.maximum(speech, np.roll(speech, -int(.12 * SR))), int(.22 * SR)), int(.3 * SR))   # opens ~0.12 s before a word, releases over ~0.5 s
m_act = rms(M.x[act & (TA > 8) & (TA < 38)]); DUCK = -34.0 - m_act; OPEN = DUCK + 9.0                       # music 13 dB under the voice while speaking, 9 dB up in the gaps
g = db(OPEN + (DUCK - OPEN) * np.clip(env * 1.15, 0, 1)); g[TA >= T_WIPE] = db(OPEN + 4.5); g[TA < 7.0] = db(OPEN + 3)   # the quiet intro (snaps and pulse) sits a little higher
g = uniform_filter1d(g, int(.05 * SR)); M.x *= g[:, None]
# ---- effects
X = Bus(D); mc = S('mouse_click'); kb = S('keyboard_typing'); k0 = peak_at(mc)
click = fade(mc[int((k0 - .012) * SR):int((k0 + .09) * SR)], .001, .05); tick = filt(fade(mc[int((k0 - .008) * SR):int((k0 + .05) * SR)], .0005, .03), 'low', 3800)
keys = [fade(kb[int(q * SR):int((q + .05) * SR)], .001, .03) for q in (.02, .13, .25, .37)]
rt = S('room_tone', -30); rumble = filt(S('subway_ambience', -22), 'low', 260); n = len(rumble); x = int(.4 * SR)
room = np.zeros((int((D + 3) * SR), 2)); i = 0
while i + len(rt) < len(room): room[i:i + len(rt)] += fade(rt, .2, .2); i += len(rt) - int(.2 * SR)
X.put(room[:int(D * SR)], 0, -15)
hall = np.zeros((int(8 * SR), 2)); i = 0
while i + n < len(hall): hall[i:i + n] += fade(rumble, .4, .4); i += n - x
hall *= (np.clip(1 - (np.arange(len(hall)) / SR - 1.2) / 4.5, 0, 1) ** 2)[:, None]; X.put(fade(hall, .5, .1), 0, -8)                # the hall settling as he starts
wf = fade(pitch(S('whoosh_fast'), 1.15)[:int(.45 * SR)], .01, .2); wh = S('whoosh_heavy'); pw = peak_at(wh)
tAtt, tPro = wt(14), wt(15)
X.put(fade(wh, .05, .1), tAtt - pw - .03, -11); X.put(fade(S('glass_ring')[int(.117 * SR):], .002, 1.2), tAtt, -11); X.put(S('impact_deep'), tPro, -10)      # the reveal
for t in (10.0, 12.5, 17.0, 19.0, 21.0, 28.0, 35.0): X.put(wf, t - .2, -19)
tRw = wt(32); j = 0; t = tRw
while t < 15.93: X.put(pitch(keys[j % 4], 1 + .06 * ((j * 7) % 5 - 2)), t, -21, pan=.3); t += .135; j += 1                             # hook rewrites flicking by
X.put(click, 16.0 - .012, -8, pan=.2); X.put(S('impact_punch'), 16.0, -15)                                                           # the hook locks
for i, k in enumerate((37, 38, 39)): X.put(pitch(tick, .8), wt(k) + .02, -12, pan=(-.4, 0, .4)[i])                                     # silences closing
for k in (40, 41, 42, 43): X.put(pitch(keys[k % 4], 1.1), wt(k), -13)                                                                # caption pops
X.put(fade(pitch(wh, 1.25), .05, .1), wt(46) - pw / 1.25 + .1, -17); tB = wt(47); X.put(click, tB + .74, -12); X.put(S('impact_punch'), tB + .75, -17)   # explode, snap back
for i in range(9): X.put(pitch(click, 1 + .045 * i), 24 + i * .25 - .012, -15, pan=(0, -.5, .7, .5, .3, -.7, .7, -.7, -.2)[i])           # bento tiles
X.put(tick, wt(55), -12, pan=-.3); X.put(tick, wt(57), -12, pan=.3)                                                                  # Long / Short
X.put(S('impact_deep'), 32.0, -13)
X.put(click, wt(76) - .012, -7)                                                                                                      # the screen drops to raw: one dry click in the quiet
X.put(fade(wh, .05, .1), T_WIPE + .5 - pw, -12)                                                                                      # the wipe
X.put(S("impact_deep"), T_END, -2); X.put(fade(pitch(S('glass_ring')[int(.117 * SR):], 1.26), .002, 1.4), T_END, -12)
x = V.x + M.x + X.x; n = int(.35 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None]
pre = x.copy(); x, Lu, TP = master(x); k = np.sqrt((x ** 2).mean()) / np.sqrt((pre ** 2).mean())
os.makedirs(SHM, exist_ok=True); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP, {len(x) / SR:.2f} s')
rep = []
for s in C['segs']:
    ws = [w for w in WD if w['p'] == s['name']]; m = (TA >= ws[0]['t']) & (TA <= ws[-1]['e']) & act
    mg = rms(V.x[m]) - rms((M.x + X.x)[m]); rep.append((s['name'], round(mg, 1)))
print('voice over music+effects while speaking, dB per phrase:', rep, '| worst', min(r[1] for r in rep))
sg = lambda a, c: rms(x[int(a * SR):int(c * SR)])
print(f'rms dBFS: open {sg(0, 7):.1f} | body {sg(8, 38):.1f} | bento (no voice) {sg(24, 28):.1f} | black before "Oh" {sg(T_BLACK + .35, wt(70) - .05):.1f} | gap before "It\'s your footage" {sg(wt(74) + .35, wt(75) - .05):.1f} | raw hold {sg(wt(77) + .5, T_WIPE - .05):.1f} | end {sg(T_END, D):.1f}')
