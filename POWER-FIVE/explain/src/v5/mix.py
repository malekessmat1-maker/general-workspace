#!/usr/bin/env python3
"""v5 mix: the founder's cleaned voice from frame 1 (production/vo/voice_v3.wav from src/v3/voice.py, words unchanged), the music
"Epic Trailer Cinematic" by AudioDollar (CC BY 4.0, production/MUSIC-LICENCE.md) cut bar line to bar line onto the film's beat grid
G_j = 0.267 + 0.70584 j s (85.0 BPM; the track's opening hit lands with the mark on frame 8):
  film 0.000-22.854  track from 0.464 s (its opening hit at 0.731 s -> film 0.267)
  film 22.854-31.324 track bar 18 onward (its bigger section, from 48.733 s)            [splice: track beat 33 -> 69]
  film 31.324-36.970 track 93.91 s onward: its own fade to silence, its drop at 96.737 s lands on "edit" (film 34.147), after DIE shatters
  film 36.970-end    track 105.21 s onward, so its last hit (108.03 s) lands at film 39.79 under the end card and rings out
Ducked so music + SFX sit at least 12 dB under the voice while he speaks (K-weighted, 400 ms windows), a low-pass sweep over
"because our mission is simple.", silence before the drop. SFX only from POWER-FIVE/sfx2 and POWER-MEANING/production/sfx-gen (trimmed, layered,
pitched, reversed, filtered). -> production/audio/mix_v5.wav at -14 LUFS, true peak under -1 dBTP."""
import json, math, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R))
S1 = WS + '/POWER-MEANING/production/sfx-gen/'; S2 = WS + '/POWER-FIVE/sfx2/'
MUSIC = R + '/assets/v5/music/epic_trailer_cinematic_audiodollar.mp3'
SR = 48000; D = 43.2; N = int(round(D * SR)); FPS = 30
WDS = json.load(open(R + '/production/v3_words.json')); ws = lambda i: WDS[i]['s']
BEAT = 60 / 85.0; G = lambda j: 0.267 + 0.70584 * j
SEGS = [(0.0, 22.854, 0.464), (22.854, 31.324, 25.879), (31.324, 36.970, 62.590), (36.970, D, 68.240)]
MISSION = (ws(95) - 0.05, ws(100) - 0.25); DROP = G(48)
def load(f, ss=0, d=None, ch=2):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32).reshape(-1, ch).astype(np.float64)
CACHE = {}
def src(n):
    if n not in CACHE: CACHE[n] = load((S2 if os.path.exists(S2 + n + '.mp3') else S1) + n + '.mp3')
    return CACHE[n]
def filt(y, hp=None, lp=None, order=2):
    if hp: y = signal.sosfilt(signal.butter(order, hp, 'hp', fs=SR, output='sos'), y, axis=0)
    if lp: y = signal.sosfilt(signal.butter(order, lp, 'lp', fs=SR, output='sos'), y, axis=0)
    return y
def cut(n, a, d, rate=1.0, fade=.02, rev=False, hp=None, lp=None, fin=.002):
    x = src(n); a0 = max(0, int((a - .003) * SR)); y = x[a0:a0 + int(d * SR * rate)].copy()
    if rev: y = y[::-1].copy()
    if rate != 1: m = int(len(y) / rate); y = signal.resample_poly(y, 1000, int(round(1000 * rate)), axis=0)[:m]
    y = filt(y, hp, lp); k = min(len(y), max(1, int(fade * SR))); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = min(len(y), max(2, int(fin * SR))); y[:k2] *= np.linspace(0, 1, k2)[:, None]
    pk = np.abs(y).max(); return y / pk if pk > 0 else y
fx = np.zeros((N + 3 * SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
wh = lambda r=1.0, d=.35: cut('whoosh_fast', .135, d, r, .16, hp=250, lp=8000, fin=.02)
whH = lambda r=1.0, rev=False, d=.9: cut('whoosh_heavy', .0, d, r, .35, rev=rev, fin=.05)
punch = lambda r=1.0, lp=4000: cut('impact_punch', .002, .45, r, .3, lp=lp)
deep = lambda r=1.0: cut('impact_deep', .0, .95, r, .6)
sub = lambda r=.7: cut('impact_deep', .0, 1.1, r, .7, lp=260)
braam = lambda r=1.0, d=2.2: cut('braam', .0, d, r, 1.0)
stamp = lambda r=1.0, d=.35: cut('stamp', 2.164, d, r, .2, lp=3000)
shutter = lambda r=1.0: cut('camera_shutter', .783, .2, r, .08)
flip = lambda r=1.0: cut('card_flip', .1, .32, r, .14)
tick = lambda r=1.0: cut('clock_tick', .003, .2, r, .1)
ring = lambda r=1.0, d=1.4: cut('glass_ring', .125, d, r, d * .7, hp=300)
stone = lambda r=1.0: cut('glass_on_stone', .70, .5, r, .3, hp=200)
type_ = lambda a, d: cut('keyboard_typing_long', a, d, 1.0, .05, hp=200)
F = lambda f: f / FPS
LAND = F(8); STOP = F(round(ws(23) * FPS))
# 1 the landing: the falling mark, the slam (sub + deep impact + punch + braam), dust, the camera rides the shockwave back
put(whH(1.6, True, .35), LAND - .3, .35); put(sub(.62), LAND, 1.0); put(deep(.95), LAND, .8); put(punch(.85, 2500), LAND, .6); put(braam(1.0, 2.6), LAND, .55)
put(cut('dust_gust', .0, 1.4, 1.0, .8, hp=150), LAND + .05, .35); put(whH(.9, d=.8), LAND + .12, .35)
# 2 the screens light up behind the mark (a CRT power-off played backwards, a low punch)
for k, f in enumerate([90, 98, 107, 116, 128]): put(cut('tv_off', .0, .5, 1.1 + .05 * k, .05, rev=True, hp=400), F(f) - .25, .22, (-.6, .6, 0, -.3, .3)[k]); put(punch(1.3, 900), F(f), .2)
# cuts: whooshes
for f in (86, 170, 239, 361, 413, 566, 666, 793, 821, 870, 912, 965, 1044): put(wh(1.1 + .07 * (f % 3), .3), F(f) - .1, .32, (-.4, .4)[f % 2])
# 3 the feed: scroll at speed, slams to a stop on "impossible"; the letters land one by one
put(cut('channel_surfing', .2, .7, 1.0, .1, hp=500), F(170), .3); put(whH(1.5, d=.7), F(170), .35)
put(stamp(1.0, .35), STOP, .6); put(sub(.75), STOP, .5); put(punch(1.0, 1800), STOP, .45)
for k in range(10):
    rel = round(ws(23) * FPS) + 1 + int(k * 1.2); z0 = 3.7 + .12 * k; th = (-6 + math.sqrt(36 + 19.62 * z0)) / 9.81
    t = F(rel) + th; put(punch(1.25 + .04 * k, 2200), t, .28, -.6 + .13 * k); put(stamp(1.3, .2), t, .18, -.6 + .13 * k)
# 4 the paper: typed on a keyboard as he says it; the fold, the bezel snaps on
for w, n in ((27, 15), (33, 12), (35, 12), (38, 14)): put(type_(.1 + .3 * (w % 3), n * .032 + .1), ws(w), .4, .2)
FOLD = F(round(ws(38) * FPS) + 9); put(flip(1.0), FOLD, .4, -.4); put(flip(.9), FOLD + .07, .4, .4); put(cut('box_lid_set_down', .05, .4, 1.4, .2), FOLD + .27, .4)
# 5 the laser slice and the snap back as the edit; EDIT lands in chrome
LZ0 = F(round(ws(41) * FPS) - 2); put(ring(2.2, .5), LZ0, .25); put(cut('tape_rewind', .3, .5, 1.8, .2, hp=900), LZ0, .2)
for k in range(6): put(wh(1.6 + .1 * k, .18), LZ0 + .04 * k, .12, (-.5, .5)[k % 2])
REA = F(round(ws(43) * FPS) + 1); put(shutter(1.0), REA, .5); put(punch(1.1, 3000), REA, .35)
EDH = F(round(ws(42) * FPS) + 3); put(sub(.7), EDH, .55); put(punch(.9, 1500), EDH, .45); put(ring(.55, 1.5), EDH, .2)
# 6 the slab rolls 90 degrees; three portrait slabs land on reels / TikToks / shorts
put(whH(1.1, d=.6), F(round(ws(50) * FPS) - 2), .4)
for k, w in enumerate((53, 54, 56)): t = F(round(ws(w) * FPS) + 2); put(deep(1.0 + .08 * k), t, .45, (-.4, 0, .4)[k]); put(punch(1.0, 1500), t, .35, (-.4, 0, .4)[k])
# 7 MOTION flies in, caption chips, the chrome 3D slams down
put(whH(1.3, d=.5), ws(60) - .2, .35, -.5); [put(flip(1.3 + .1 * k), ws(63) + .066 * k, .3, (.4, -.3, .2)[k]) for k in range(3)]
put(whH(1.2, True, .5), ws(66) - .45, .3); put(sub(.7), F(round(ws(66) * FPS) + 1), .55); put(ring(.5, 1.6), F(round(ws(66) * FPS) + 1), .25)
# 8 the calendar rises; tiles drop into days; launched as light trails
put(cut('box_lid_set_down', .05, .3, 1.0, .2), F(668), .3)
for w in (69, 70, 71, 72, 73, 74): put(stamp(1.25, .22), F(round(ws(w) * FPS)), .32, .2)
LAUNCH = F(round(ws(79) * FPS) - 6); put(cut('riser_short', .0, .8, 1.3, .3), LAUNCH - .4, .3); [put(whH(1.6 + .1 * k, d=.5), LAUNCH + k / FPS, .2, (-.6, .6)[k % 2]) for k in range(6)]
# 9 the raw clip slides into the monolith; 24 ticks; the revision deck; the chrome infinity
IN1 = F(round(ws(86) * FPS) + 6); put(whH(1.2, d=.5), IN1 - .5, .35); put(punch(.8, 900), IN1, .45)
T0, T1 = F(round(ws(87) * FPS) + 2), F(round(ws(91) * FPS) + 6)
for k in range(24): put(tick(1.0 + .02 * k), T0 + (T1 - T0) * k / 23, .32, -.7 + 1.4 * k / 23)
FL0 = F(round(ws(92) * FPS)); [put(flip(1.1 + .06 * k), FL0 + k * 4 / FPS, .45, (-.4, .4)[k % 2]) for k in range(4)]
INF = F(round(ws(92) * FPS) + 17); put(ring(1.0, 1.4), INF, .3); put(punch(1.2, 2500), INF, .3)
# 10 the mission: quiet; the words land; DIE slams, shatters (glass and stone, pitched), the drop on "edit"
NG = F(round(ws(100) * FPS)); put(deep(.8), NG, .4); SH_ = F(round(ws(103) * FPS)); put(punch(.9, 1500), SH_, .35)
FD = F(round(ws(105) * FPS)); put(sub(.6), FD + 2 / FPS, .7); put(deep(.85), FD + 2 / FPS, .55)
SHAT = FD + 4 / FPS
for k in range(9): put(stone(.8 + .12 * k), SHAT + .02 * k + .03 * (k % 3), .55, -.5 + .12 * k)
put(ring(1.6, 1.2), SHAT, .25); put(ring(2.1, .9), SHAT + .05, .18); put(cut('glass_on_stone', .7, 1.2, .5, .6), SHAT, .4)
for k in range(7): put(stone(.6 + .08 * k), SHAT + .5 + .17 * k, .3, (-.4, .4)[k % 2])
put(cut('riser_long', .0, 1.55, 1.0, .02, fin=.2), DROP - 1.53, .35)
put(sub(.6), DROP, 1.0); put(deep(.9), DROP, .75); put(braam(.9, 2.4), DROP, .5)
# 11 the end: the hero pull back, the track's last hit with a light sweep
put(whH(.8, d=1.2), F(1044) + .05, .4); put(sub(.6), G(56), .75); put(ring(.84, 2.2), G(56) + .02, .25)
fx = fx[:N]
# ---- voice ----
voice = np.zeros((N, 2)); v = load(R + '/production/vo/voice_v3.wav', ch=1)[:, 0]; voice[:len(v)] = v[:N, None]
hop = int(.01 * SR); ve = np.array([np.sqrt(np.mean(v[i:i + hop] ** 2)) for i in range(0, len(v) - hop, hop)]); vdb = 20 * np.log10(ve + 1e-9)
speech = np.zeros(int(D * 100) + 2); speech[:len(vdb)] = (vdb > -45).astype(float)
# hold the mask across short dips inside words; then attack 40 ms / release 300 ms
from scipy.ndimage import maximum_filter1d
speech = maximum_filter1d(speech, 18)
sm = np.zeros_like(speech); a_, r_ = 1 - np.exp(-1 / 4), 1 - np.exp(-1 / 30)
for i in range(1, len(speech)): sm[i] = sm[i - 1] + (a_ if speech[i] > sm[i - 1] else r_) * (speech[i] - sm[i - 1])
# ---- music: four segments of the track, bar line to bar line (see the header)
trk = load(MUSIC); mus = np.zeros((N, 2)); xf = int(.015 * SR)
for f0, f1, off in SEGS:
    i0, i1 = int(round(f0 * SR)), min(N, int(round(f1 * SR)) + xf); j = int(round((f0 + off) * SR)); y = trk[j:j + (i1 - i0)].copy()
    if f0 > 0: y[:xf] *= np.linspace(0, 1, xf)[:, None]
    if f1 < D: y[-xf:] *= np.linspace(1, 0, xf)[:, None]
    mus[i0:i0 + len(y)] += y
tt = np.arange(N) / SR
# the mission beat: a low-pass sweep down over "because our mission is simple.", the drop back on "No good idea" (the splice)
m0, m1 = MISSION; m2 = DROP; vers = [mus, filt(mus, None, 3000, 4), filt(mus, None, 900, 4), filt(mus, None, 320, 4)]
p = np.clip((tt - m0) / (m1 - m0 - .05), 0, 1) * 3; p[tt >= m2] = 0
lpmus = np.zeros_like(mus)
for k in range(4): w = np.clip(1 - np.abs(p - k), 0, 1); lpmus += vers[k] * w[:, None]
mus = lpmus * np.where((tt >= m0) & (tt < m1), 10 ** (-3 / 20), np.where((tt >= m1) & (tt < m2), 10 ** (-7 / 20) * np.clip((m2 - .06 - tt) / .1, 0, 1) ** .5, 1.0))[:, None]   # under the riser: thin, a breath of silence, then the drop
# duck under speech; the first 0.25 s (the drop under the mark slam) stays fuller; after the last word the music is free
duck = np.interp(tt, np.arange(len(sm)) / 100, sm); duck[tt < .25] *= np.clip(tt[tt < .25] / .25, 0, 1) * .5
end_v = WDS[-1]['e'] + .1; duck[tt > end_v] *= np.clip(1 - (tt[tt > end_v] - end_v) / .4, 0, 1)
meter = pyln.Meter(SR)
mask = np.interp(tt, np.arange(len(speech)) / 100, speech) > .5
def lufs(x): return meter.integrated_loudness(x)
VG = 10 ** ((-16 - lufs(voice[mask])) / 20); voice *= VG
DUCK_DB = -9.0
def music_gain(bed):
    g = 10 ** ((bed + DUCK_DB * duck) / 20); return mus * g[:, None]
W4 = int(.4 * SR); WIN = [i for i in range(0, N - W4, W4 // 2) if mask[i:i + W4].mean() > .8]
def kdiffs(vv, mmx):                      # K-weighted loudness difference voice - music in 400 ms windows while he speaks
    out = []
    for i in WIN:
        a, b = meter.integrated_loudness(vv[i:i + W4]), meter.integrated_loudness(mmx[i:i + W4])
        if np.isfinite(a) and np.isfinite(b): out.append(a - b)
    return np.array(out)
bed = 0.0
for _ in range(10):                      # the music alone: its 10th-percentile window while he speaks sits 15 dB under the voice (room left for the hits)
    mm = music_gain(bed); dd = kdiffs(voice, mm); step = np.percentile(dd, 10) - 15.0; bed += step
    if abs(step) < .2: break
mm = music_gain(bed)
fade = int(1.2 * SR); mm[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.3
FG = .5
fxd = fx * FG * (10 ** (-5 * duck / 20))[:, None]
# where music + hits would come within 12.5 dB of the voice while he speaks, pull the hits down in that window (smoothed)
for _ in range(3):
    gain = np.ones(N)
    for i in WIN:
        v_, m_, f_ = meter.integrated_loudness(voice[i:i + W4]), meter.integrated_loudness(mm[i:i + W4]), meter.integrated_loudness(fxd[i:i + W4])
        if not (np.isfinite(v_) and np.isfinite(f_)): continue
        allow = 10 ** ((v_ - 12.8) / 10) - (10 ** (m_ / 10) if np.isfinite(m_) else 0); fp = 10 ** (f_ / 10)
        g_ = 1.0 if fp <= allow else (np.sqrt(max(allow, 1e-12) / fp) if allow > 0 else .05); gain[i:i + W4] = np.minimum(gain[i:i + W4], max(g_, .05))
    gain = np.minimum.accumulate(gain[::-1])[::-1] * 0 + gain; gs = signal.filtfilt(np.ones(480) / 480, [1], gain); fxd *= np.clip(gs, .05, 1)[:, None]
# then any window still under 12.5 dB: music and hits come down together there
for _ in range(4):
    gain = np.ones(N); bad = 0
    for i in WIN:
        v_, b_ = meter.integrated_loudness(voice[i:i + W4]), meter.integrated_loudness((mm + fxd)[i:i + W4])
        if np.isfinite(v_) and np.isfinite(b_) and v_ - b_ < 12.8: gain[i:i + W4] = np.minimum(gain[i:i + W4], 10 ** ((v_ - b_ - 12.8) / 20)); bad += 1
    if not bad: break
    gs = np.clip(signal.filtfilt(np.ones(960) / 960, [1], gain), .05, 1)[:, None]; mm *= gs; fxd *= gs
mix = voice + mm + fxd
def tpk(x): return 20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
def limit(x, ceil=10 ** (-1.5 / 20)):
    pk = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:len(x)]; w2 = int(.004 * SR)
    m = np.array([pk[max(0, i - w2):i + w2 + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, 1)[:, None]
for _ in range(6): gl = 10 ** ((-14.0 - lufs(mix)) / 20); mix = limit(mix * gl); voice *= gl; mm *= gl; fxd *= gl
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix_v5.wav', mix, SR, subtype='PCM_24')
sf.write(R + '/production/audio/stem_v5_voice.wav', voice, SR, subtype='PCM_24'); sf.write(R + '/production/audio/stem_v5_music.wav', mm, SR, subtype='PCM_24')
# voice-over-music check (K-weighted, 400 ms windows while speaking)
d = kdiffs(voice, mm + fxd)
REP = (f'mix LUFS {lufs(mix):.2f} | ~true peak {tpk(mix):.2f} dBTP | voice over music+SFX while speaking (K-weighted): integrated {lufs(voice[mask]) - lufs((mm + fxd)[mask]):.1f} dB, '
      f'400 ms windows median {np.median(d):.1f} dB, 10th pct {np.percentile(d, 10):.1f} dB, min {d.min():.1f} dB (n={len(d)}) | bed {bed:.1f} dB'); print(REP); open(R + '/production/audio/mix_v5_report.txt', 'w').write(REP + chr(10))
