#!/usr/bin/env python3
"""Sound mix for POWER-EXPLAIN v2. Cold open: one bar of the track's hardest part ("Trap Beat Banger With Rolling Hi-Hats", Alex Morgan,
CC BY 4.0, track bar 56) at full power under five hard cuts, then an impact, a tape stop of the music and the recorded tape rewind.
The grey draft has room tone and mouse clicks; the music clip is dropped on (track bar 0) thin and band-limited and opens up in steps as the
film edits itself, full from service 04; one bar-line splice puts the track's own breakdown under the end of the mission and its drop on the end card. Foley only from the recorded libraries (POWER-FIVE/sfx2 and
POWER-MEANING/production/sfx-gen): trimmed, layered, pitched by resampling, reversed, filtered. No oscillators or noise generators.
-> production/audio/mix.wav at -14 LUFS, true peak under -1 dBTP."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); WS = os.path.dirname(os.path.dirname(R))
S1 = WS + '/POWER-MEANING/production/sfx-gen/'; S2 = WS + '/POWER-FIVE/sfx2/'
C = json.load(open(R + '/production/cues.json')); T = C['T']; M = C['MUSIC']; D = C['D']; SR = 48000; N = int(round(D * SR))
def load(f, ss=0, d=None):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
CACHE = {}
def src(n):
    if n not in CACHE: CACHE[n] = load((S2 if os.path.exists(S2 + n + '.mp3') else S1) + n + '.mp3')
    return CACHE[n]
def filt(y, hp=None, lp=None, order=2):
    if hp: y = signal.sosfilt(signal.butter(order, hp, 'hp', fs=SR, output='sos'), y, axis=0)
    if lp: y = signal.sosfilt(signal.butter(order, lp, 'lp', fs=SR, output='sos'), y, axis=0)
    return y
def cut(n, a, d, rate=1.0, fade=.02, rev=False, hp=None, lp=None, fin=.002, norm=True):
    x = src(n); a0 = max(0, int((a - .003) * SR)); y = x[a0:a0 + int(d * SR * rate)].copy()
    if rev: y = y[::-1].copy()
    if rate != 1: m = int(len(y) / rate); y = signal.resample_poly(y, 1000, int(round(1000 * rate)), axis=0)[:m]
    y = filt(y, hp, lp); k = min(len(y), max(1, int(fade * SR))); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = min(len(y), max(2, int(fin * SR))); y[:k2] *= np.linspace(0, 1, k2)[:, None]
    pk = np.abs(y).max(); return y / pk if (norm and pk > 0) else y
fx = np.zeros((N + 3 * SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
# ---- the kit (onsets measured from the files) ----
click = lambda k=0, r=1.0: cut('mouse_clicks', [.418, .735, .187][k % 3], .075, r, .03, hp=300)
click2 = lambda r=1.0: cut('mouse_click', 1.607, .09, r, .04, hp=400)
key = lambda a, r=1.0: cut('keyboard_typing_long', a, .07, r, .03, hp=200)
wh = lambda r=1.0, d=.4: cut('whoosh_fast', .135, d, r, .18, hp=200, lp=7000, fin=.03)
whH = lambda r=1.0, rev=False: cut('whoosh_heavy', .0, .95, r, .4, rev=rev, fin=.06)
upl = lambda r=1.0: cut('upload_whoosh', .0, .7, r, .25, hp=150)
punch = lambda r=1.0, lp=4000: cut('impact_punch', .002, .5, r, .3, lp=lp)
deep = lambda r=1.0: cut('impact_deep', .0, .95, r, .6)
stamp = lambda r=1.0, d=.4: cut('stamp', 2.164, d, r, .2, lp=3000)
shutter = lambda r=1.0: cut('camera_shutter', .783, .22, r, .1)
flip = lambda r=1.0: cut('card_flip', .1, .35, r, .15)
tick = lambda r=1.0: cut('clock_tick', .003, .2, r, .1)
chime = lambda r=1.0: cut('notification_chime', .0, 1.4, r, .6)
ding = lambda r=1.0: cut('gameshow_ding', .0, 1.2, r, .6)
send = lambda r=1.0: cut('message_send', .29, .8, r, .4)
def chord(base=1.0, d=1.4, notes=(1.0, 1.26, 1.5, 2.0)):          # the recorded glass ring pitched into a major chord
    y = None
    for k, r in enumerate(notes):
        c = cut('glass_ring', .125, d, base * r, d * .7, hp=300) * (1.0 if k == 0 else .7); c = np.pad(c, ((int(k * .025 * SR), 0), (0, 0)))
        if y is None: y = c
        else: n = max(len(y), len(c)); y = np.pad(y, ((0, n - len(y)), (0, 0))) + np.pad(c, ((0, n - len(c)), (0, 0)))
    return y / np.abs(y).max()
# ---- the raw draft: room tone and the mouse ----
# ---- cold open: a hit on frame 1, a swish on every cut ----
put(punch(.95), 0, .8); put(deep(1.0), 0, .6)
for j, c in enumerate(T['co'][1:]): put(wh(1.5 + .1 * j, .22), c - .05, .28, (-.5, .5, -.3, .3)[j]); put(punch(1.4, 6000), c, .18)
# ---- the hard stop and the rewind ----
put(punch(.8, 2500), T['stop'], 1.0); put(deep(.85), T['stop'], .7); put(stamp(.8, .3), T['stop'], .4)
rw = cut('tape_rewind', .3, T['rw1'] - T['stop'] - .02, 1.6, .06, fin=.03); put(rw, T['stop'] + .02, .55)
put(cut('stamp', 2.164, .25, .7, .15, lp=1500), T['rw1'] - .01, .45)          # the tape clunks to a stop
# ---- the raw draft: room tone and the mouse ----
put(click(0), T['l1'] + .01, .45, .2); put(click(2, 1.05), T['l2'], .4, .2)
put(click(1), T['grab'] + .05, .45, .55); put(cut('mouse_clicks', .187, .06, 1.25, .03, hp=500), T['grab'] + .12, .2, .55)
put(click(2, .95), T['mdrop'], .6, -.3); put(click2(.9), T['mdrop'] + .005, .35, -.3)
put(click(0, 1.0), T['dsel'], .55, .3)
# ---- the edit lands ----
put(wh(1.25, .35), T['drop'] - .02, .45, -.2); put(punch(1.05), T['drop'], .55); put(deep(1.1), T['drop'], .35)
put(stamp(1.7, .22), T['dot'], .35); put(click2(1.6), T['dot'], .25)
put(wh(1.4, .3), T['drums'] - .12, .25); put(wh(1.5, .3), T['who3'] - .1, .25)
# 01 ideas & scripts: select, delete, type
put(wh(1.1, .4), T['s1'] - .12, .45); put(click(0, 1.05), T['sel'], .45)
put(key(.857, .9), T['dele'], .6)
ty = cut('keyboard_typing_long', .05, T['type1'] - T['type0'], 1.0, .08, hp=150, norm=False); put(ty / np.abs(ty).max(), T['type0'], .55)
put(chime(1.12), T['s1ok'], .22); put(click2(1.3), T['s1ok'], .3)
# 02 long-form: cut, grade, sound
put(wh(1.0, .4), T['s2'] - .12, .45)
put(shutter(1.0), T['s2cut'], .5); put(punch(1.3, 6000), T['s2cut'], .35)
put(upl(.9), T['s2grade'] - .2, .35); put(chord(1.0, 1.2, (1.0, 1.5)), T['s2grade'], .3)
put(punch(.8, 2500), T['s2sound'], .5); put(deep(1.0), T['s2sound'], .3)
for j in range(3): put(click2(1.5 + .1 * j), T['s2yt'] + j * T['B'], .12, .5)
# 03 short-form: the frame turns into a phone, captions land
put(whH(1.05), T['s3'] - .05, .55); put(flip(1.0), T['s3'] + T['s3turn'] - .02, .5); put(punch(1.2, 5000), T['s3'] + T['s3turn'], .3)
tt = cut('touchscreen_typing', .06, .75, 1.0, .1, hp=300); put(tt, T['s3caps'], .4, -.3)
put(upl(1.1), T['s3caps'] - .15, .25)
# 04 motion & 3D
for j, d in enumerate([0, .12, .24]): put(wh(1.3 + .15 * j, .3), T['s4'] + d - .05, .3, (-.4, 0, .4)[j])
put(punch(1.0), T['s4'], .55)
put(whH(1.2, True), T['s4mark'] - .55, .3); put(whH(.9), T['s4mark'], .35); put(deep(.95), T['s4mark'] + .62, .55); put(stamp(1.1, .3), T['s4mark'] + .62, .3)
put(flip(1.2), T['s4sub'], .35, .3); put(click(1, 1.0), T['s4click'], .6, .3); put(chime(1.0), T['s4click'] + .02, .3, .3)
put(wh(1.2, .3), T['s4stream'] - .08, .3, .3); put(send(1.1), T['s4alert'], .3, .2)
put(flip(1.4), T['s4end'], .3, .5)
for j in range(3): put(click2(1.4), T['s4lab'] + j * .12, .15)
# 05 strategy: the film becomes a tile
put(whH(1.0, True), T['s5'] - .5, .3); put(whH(.85), T['s5'], .4); put(stamp(1.3, .3), T['s5'] + .75, .3)
for j in range(3): put(flip(1.1 + .08 * j), T['s5var'] + j * .14, .3, .4)
put(click(0), T['s5pick'], .55, .3); put(ding(1.0), T['s5pick'] + .02, .3, .3)
put(tick(1.2), T['s5fill'], .7, .2); put(tick(1.35), T['s5fill'] + .25, .7, .4)
# 06 distribution: posted, scheduled, queued, on phones
put(wh(1.1, .35), T['s6'] - .1, .3)
put(send(1.0), T['s6posted'], .5); put(tick(1.0), T['s6sched'], .9, .2); put(click(2, 1.1), T['s6queue'], .45, .4)
vb = cut('phone_vibrate_wood', .06, .42, 1.0, .1); put(vb, T['s6phones'] + .45, .35, .3); put(vb, T['s6phones'] + .6, .25, .55)
put(chime(1.0), T['s6phones'] + .45, .3, .4); put(chime(1.19), T['s6phones'] + .6, .2, .55); put(chime(1.33), T['s6phones'] + .75, .16, .7)
# how it works: four slams
for j, h in enumerate(T['h']):
    put(wh(1.2, .28), h - .12, .3, .3); put(punch(1.0 - .05 * j, 3500), h, .7); put(stamp(1.0, .35), h + .01, .35)
# 100%: the mission
put(cut('success_sting', .003, 1.9, 1.0, .8), T['mis'], .5); put(deep(.9), T['mis'], .4)
put(cut('marker_strike_write', .0, 1.1, 1.0, .3, hp=800), T['misW0'] + 17 * T['misStep'], .3)   # the marker runs with the highlighted words (word 17 on)
# the end
put(whH(1.0, True), T['end'] - .6, .25); put(deep(.85), T['end'], .7); put(punch(.85, 3000), T['end'], .5); put(chord(1.0, 1.8), T['end'] + .02, .45)
put(click(1, .95), T['endClick'], .55, .2); put(chord(1.26, 1.2, (1.0, 1.5)), T['endClick'] + .02, .2)
fx = fx[:N]
# ---- room tone: overlap-added grains of the recorded room tone and night room, so it never loops audibly ----
rt = np.concatenate([src('room_tone') / max(1e-6, np.abs(src('room_tone')).max()), src('night_room') / max(1e-6, np.abs(src('night_room')).max())])
gl = int(.5 * SR); hop = gl // 2; win = np.hanning(gl)[:, None]; room = np.zeros((N + gl, 2)); rng = np.random.default_rng(7)
for i in range(0, N, hop): a = rng.integers(0, len(rt) - gl); room[i:i + gl] += rt[a:a + gl] * win
room = filt(room[:N], 60, 7000); room /= np.sqrt(np.mean(room ** 2)) + 1e-9
tt_ = np.arange(N) / SR; roomg = np.where((tt_ >= T['rw1'] - .15) & (tt_ < T['drop']), 1.0, .35)
# ---- music ----
trk = load(WS + '/POWER-FIVE/explain/' + M['file']); mus = np.zeros((N, 2)); cold = np.zeros((N, 2)); xf = int(.02 * SR)
def seg(t0, t1, ts):                      # film [t0, t1) plays track from ts
    i0, i1 = int(round(t0 * SR)), int(round(t1 * SR)); j = int(round(ts * SR)); y = trk[j:j + (i1 - i0)].copy()
    y[:xf] *= np.linspace(0, 1, xf)[:, None]; y[-xf:] *= np.linspace(1, 0, xf)[:, None]; return i0, y
# cold open: one bar of the track's return, full power, then a tape stop (playback rate falls to zero, pitch with it)
i0, y = seg(0, M['cold_end'], M['cold_track']); y[:xf] = trk[int(M['cold_track'] * SR):int(M['cold_track'] * SR) + xf]; cold[i0:i0 + len(y)] += y
TS = .42; n = int(TS * SR); r = np.linspace(1, 0, n) ** 1.3; pos = int((M['cold_track'] + M['cold_end']) * SR) + np.cumsum(r)
tsp = np.stack([np.interp(pos, np.arange(len(trk)), trk[:, c]) for c in (0, 1)], 1) * np.linspace(1, 0, n)[:, None] ** .6
tsp = filt(tsp, None, 5000); s0 = int(M['cold_end'] * SR); cold[s0:s0 + n] += tsp
# from the drop: the track from its first bar, one splice to its breakdown, its drop on the end card
i0, y = seg(M['enter'], M['splice_film'] + .02, M['enter_track']); mus[i0:i0 + len(y)] += y
i0, y = seg(M['splice_film'] - .0, D + .1, M['splice_track']); mus[i0:i0 + len(y)] += y[:N - i0]
# staged opening: the music arrives thin and opens up as the film is edited
ST = [(M['enter'], 500, 3500, 3.0), (T['s1'], 260, 6500, 2.5), (T['s2sound'], 100, 11000, .5), (T['s3caps'], 45, 16000, 0.0), (T['s4'], None, None, 0.0)]
ver = [filt(mus, hp, lp, 4) * 10 ** (gdb / 20) if hp else mus for (_, hp, lp, gdb) in ST]
w = np.zeros((len(ST), N))
for k, (ts, *_r) in enumerate(ST):
    on = np.clip((tt_ - ts + .06) / .12, 0, 1); offt = ST[k + 1][0] if k + 1 < len(ST) else 1e9; off = np.clip((offt + .06 - tt_) / .12, 0, 1); w[k] = np.minimum(on, off)
mus = sum(ver[k] * w[k][:, None] for k in range(len(ST)))
fo = int(M['fade'] * SR); mus[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5; mus = mus + cold
MG, FG, RG = .55, .45, .016
mix = mus * MG + fx * FG + room * RG * roomg[:, None]
meter = pyln.Meter(SR)
def tpk(x): return 20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
def limit(x, ceil=10 ** (-1.5 / 20)):
    pk = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:len(x)]; w2 = int(.004 * SR)
    m = np.array([pk[max(0, i - w2):i + w2 + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, 1)[:, None]
for _ in range(6): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix.wav', mix, SR, subtype='PCM_24')
print(f'mix LUFS {meter.integrated_loudness(mix):.2f} | sample peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | ~true peak {tpk(mix):.2f} dBTP | fx vs music {meter.integrated_loudness(fx[int(5*SR):] * FG) - meter.integrated_loudness(mus[int(5*SR):] * MG):+.1f} LU')
print('splice check: film', M['splice_film'], '-> track', M['splice_track'])
