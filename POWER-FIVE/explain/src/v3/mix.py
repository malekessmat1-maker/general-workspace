#!/usr/bin/env python3
"""v3 mix: the founder's cleaned voice from frame 1 (production/vo/voice_v3.wav, made by src/v3/voice.py), the music
("Trap Beat Banger With Rolling Hi-Hats", Alex Morgan, CC BY 4.0) mapped per production/v3_shots.json (track bar 56 on frame 1, a bar-line splice to
bar 32 on "No good idea", a splice to bar 79 so the track's own ending lands under the end card), ducked so it sits at least 12 dB under the voice
while he speaks and breathes in the gaps and at the end; a low-pass sweep under "our mission is simple." and the drop back on "No good idea".
Hits on most cuts from the recorded libraries only (POWER-FIVE/sfx2, POWER-MEANING/production/sfx-gen). -> production/audio/mix_v3.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R))
S1 = WS + '/POWER-MEANING/production/sfx-gen/'; S2 = WS + '/POWER-FIVE/sfx2/'
C = json.load(open(R + '/production/v3_shots.json')); SH = C['shots']; M = C['MUSIC']; D = C['D']; SR = 48000; N = int(round(D * SR)); B = C['B']
WDS = json.load(open(R + '/production/v3_words.json'))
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
stamp = lambda r=1.0, d=.35: cut('stamp', 2.164, d, r, .2, lp=3000)
shutter = lambda r=1.0: cut('camera_shutter', .783, .2, r, .08)
click = lambda r=1.0: cut('mouse_clicks', .418, .07, r, .03, hp=300)
flip = lambda r=1.0: cut('card_flip', .1, .32, r, .14)
tick = lambda r=1.0: cut('clock_tick', .003, .2, r, .1)
chime = lambda r=1.0: cut('notification_chime', .0, 1.3, r, .6)
def chord(base=1.0, d=1.5, notes=(1.0, 1.26, 1.5, 2.0)):
    y = None
    for k, r in enumerate(notes):
        c = cut('glass_ring', .125, d, base * r, d * .7, hp=300) * (1.0 if k == 0 else .7); c = np.pad(c, ((int(k * .025 * SR), 0), (0, 0)))
        y = c if y is None else np.pad(y, ((0, max(len(y), len(c)) - len(y)), (0, 0))) + np.pad(c, ((0, max(len(y), len(c)) - len(c)), (0, 0)))
    return y / np.abs(y).max()
TR = ['punch', 'whip', 'punch', 'zoom', 'whip', 'flash']
for k, (t0, t1, clip, s0, sp, kind, ex) in enumerate(SH):
    tr = 'fade' if ex.get('slow') else 'flash' if ex.get('big') else TR[k % len(TR)]
    if k == 0 or clip in ('mark', 'end') or tr == 'fade': continue
    pan = (-.35, .35)[k % 2]
    if tr == 'whip': put(wh(1.2 + .05 * (k % 3), .3), t0 - .07, .32, pan)
    elif tr == 'punch': put(punch(1.25, 3000), t0, .30, pan); put(wh(1.6, .18), t0 - .04, .14, pan)
    elif tr == 'zoom': put(whH(1.5, d=.4), t0 - .08, .22, pan)
    elif tr == 'flash': put(shutter(1.0), t0, .30, pan); put(punch(1.1, 5000), t0, .22)
    # specials
    if ex.get('ui') == 'feed': put(stamp(1.15, .3), ex['stop'], .5); put(punch(.9, 2500), ex['stop'], .35)
    if ex.get('snap'): put(shutter(1.1), ex['snap'], .5); put(wh(1.3, .25), ex['snap'] - .08, .35); put(chord(1.0, .9, (1.0, 1.5)), ex['snap'] + .02, .16)
    if ex.get('fx') == 'motion': put(flip(1.2), t0 + .02, .3, -.4); put(click(1.0), t0 + .55, .55, -.4); put(chime(1.0), t0 + .57, .2, -.4); put(wh(1.4, .3), t0 + .2, .22, .4)
    if ex.get('fx') == 'captions': [put(punch(1.5 + .1 * j, 6000), t0 + .08 + j * .22, .22, (-.5, .5, .2)[j]) for j in range(3)]
    if ex.get('fx') == '3d': put(whH(1.0, True, .7), t0 - .45, .25); put(whH(.85), t0, .3); put(deep(.95), t0 + .7, .4)
    if ex.get('fx') == 'calendar': [put(flip(1.05 + .06 * j), t0 + .15 + j * .12, .22, .3) for j in range(5)]
    if ex.get('fx') == 'clock': [put(tick(1.0 + .15 * j), t0 + j * B, .55, .2) for j in range(int((t1 - t0) / B) + 1)]
    if ex.get('ui') == 'notif':
        vb = cut('phone_vibrate_wood', .06, .42, 1.0, .1); put(vb, t0 + .1, .3, .3)
        for j in range(3): put(chime(1.0 + .19 * j), t0 + .12 + j * .28, .22, .3)
    if clip == 'mixkit-1793': put(cut('phone_vibrate_wood', .565, .4, 1.0, .1), t0 + .15, .3)
    if ex.get('ui') == 'upload': put(cut('upload_whoosh', .0, .7, 1.0, .25, hp=150), t0 + .05, .4); put(cut('success_sting', .003, 1.0, 1.3, .5), t0 + .7, .22)
    if clip == 'revisions': [put(click(1.2 + .08 * (j % 4)), t0 + j * .1, .25, (-.3, .3)[j % 2]) for j in range(int((t1 - t0) / .1))]
# the hook, the mission and the end
put(deep(1.0), 0, .75); put(punch(.95), 0, .7); put(chord(1.0, 1.2, (1.0, 1.5)), 0.02, .18)
mis = [s for s in SH if s[6].get('slow')][0]; big = [s for s in SH if s[6].get('big')][0]
put(whH(1.0, True, .9), big[0] - .9, .32); put(deep(.9), big[0], .8); put(punch(.9, 2500), big[0], .5)
mk = [s for s in SH if s[2] == 'mark'][0]; en = [s for s in SH if s[2] == 'end'][0]
put(deep(1.0), mk[0], .7); put(punch(1.0), mk[0], .6); put(whH(1.1, True, .5), mk[0] - .5, .25)
put(chord(1.0, 1.8), en[0] + .02, .3); put(wh(1.1, .4), en[0] - .1, .25)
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
# ---- music ----
trk = load(R + '/' + M['file']); mus = np.zeros((N, 2)); xf = int(.015 * SR)
for f0, f1, ts in M['segs']:
    i0, i1 = int(round(f0 * SR)), min(N, int(round(f1 * SR)) + xf); j = int(round(ts * SR)); y = trk[j:j + (i1 - i0)].copy()
    if f0 > 0: y[:xf] *= np.linspace(0, 1, xf)[:, None]
    if f1 < D: y[-xf:] *= np.linspace(1, 0, xf)[:, None]
    mus[i0:i0 + len(y)] += y
tt = np.arange(N) / SR
# the mission beat: a low-pass sweep down over "because our mission is simple.", the drop back on "No good idea" (the splice)
m0, m1 = mis[0], big[0]; vers = [mus, filt(mus, None, 3000, 4), filt(mus, None, 900, 4), filt(mus, None, 320, 4)]
p = np.clip((tt - m0) / (m1 - m0 - .05), 0, 1) * 3; p[tt >= m1] = 0
lpmus = np.zeros_like(mus)
for k in range(4): w = np.clip(1 - np.abs(p - k), 0, 1); lpmus += vers[k] * w[:, None]
mus = lpmus * np.where((tt >= m0) & (tt < m1), 10 ** (-3 / 20), 1.0)[:, None]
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
for _ in range(10):                      # the voice must sit >= 12 dB over the music while speaking: target its 10th percentile window at 12.5 dB
    mm = music_gain(bed); dd = kdiffs(voice, mm); step = np.percentile(dd, 10) - 12.5; bed += step
    if abs(step) < .2: break
mm = music_gain(bed)
fade = int(1.2 * SR); mm[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.3
FG = .42
mix = voice + mm + fx * FG
def tpk(x): return 20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
def limit(x, ceil=10 ** (-1.5 / 20)):
    pk = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:len(x)]; w2 = int(.004 * SR)
    m = np.array([pk[max(0, i - w2):i + w2 + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, 1)[:, None]
for _ in range(6): gl = 10 ** ((-14.0 - lufs(mix)) / 20); mix = limit(mix * gl); voice *= gl; mm *= gl; fx *= gl
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix_v3.wav', mix, SR, subtype='PCM_24')
sf.write(R + '/production/audio/stem_v3_voice.wav', voice, SR, subtype='PCM_24'); sf.write(R + '/production/audio/stem_v3_music.wav', mm, SR, subtype='PCM_24')
# voice-over-music check (K-weighted, 400 ms windows while speaking)
d = kdiffs(voice, mm)
print(f'mix LUFS {lufs(mix):.2f} | ~true peak {tpk(mix):.2f} dBTP | voice over music while speaking (K-weighted): integrated {lufs(voice[mask]) - lufs(mm[mask]):.1f} dB, '
      f'400 ms windows median {np.median(d):.1f} dB, 10th pct {np.percentile(d, 10):.1f} dB, min {d.min():.1f} dB (n={len(d)}) | bed {bed:.1f} dB')
