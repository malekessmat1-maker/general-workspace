#!/usr/bin/env python3
"""v4 soundtrack (v3 mix; the edit beat, the voice cards and the URL-free end card re-spotted) -> WORK/mix.wav: the cloned founder voice forward; CC BY music on a fader; effects on their own bus. While the voice speaks,
music + effects together are held >= 12 dB under it (measured per phrase, RMS, and pulled down where needed). v3 adds the 3D moments:
glass shatter (hook), metal lock snap (each unlock), heavy slam (7/7), light-sweep shimmers (end card);
effects are recorded sounds from the repo libraries only (POWER-MEANING/production/sfx-gen, POWER-FIVE/sfx2), trimmed/pitched/filtered."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
from scipy.ndimage import uniform_filter1d
C = json.load(open(CUES)); MK = C['MARK']; N = int(D * SR)
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
def S(name, lead=True, thr=-36, dur=None):        # a library sound, trimmed to its true onset
    f = f'{SFX1}/{name}.mp3' if os.path.exists(f'{SFX1}/{name}.mp3') else f'{SFX2}/{name}.mp3'; a = load(f)
    if lead:
        m = np.abs(a).max(1); i = np.argmax(m > db(thr) * m.max()); a = a[max(0, i - int(.003 * SR)):]
    if dur: a = fade(a[:int(dur * SR)], .002, min(.08, dur / 3))
    return a
vo = st(load(WORK + '/vo/vo_track.wav', mono=True))[:N]; vo = filt(vo, 'high', 80, 2)
mu = load(MUSIC); mus = np.zeros((N, 2)); seg = cut(mu, FILM0_IN_TRACK, FILM0_IN_TRACK + D); mus[:len(seg)] = seg
# music fader (dB): build under the hook, drop on the smash, carved out for the voice-clone reveal, under every phrase
gdb = np.zeros(N); T = lambda t: int(t * SR)
gdb[:T(2.0)] = np.linspace(-20, -9, T(2.0))
OPEN = -4.0; gdb[T(2.0):] = OPEN
for (a, b) in [(B(38), B(48))]: gdb[T(a):T(b)] = -40                    # "this voice? I never recorded it": music gone, then back on the unlock
segs = []
for c in C['CAPS']:
    a, b = c['words'][0]['on'] - .08, c['words'][-1]['end'] + .15; segs.append((a, b, c['text']))
    v = rms(vo, a, b); m = rms(mus, a, b) + np.median(gdb[T(a):T(b)]); want = v - 11.5 - (m - np.median(gdb[T(a):T(b)]))
    i, j = T(a - .15), T(b + .25); gdb[i:j] = np.minimum(gdb[i:j], want)
gdb[T(D - 1.6):] += np.linspace(0, -30, N - T(D - 1.6))
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.12 * SR)), int(.06 * SR)); mus = mus * db(gdb)[:, None]
# low-pass the hook's build and the clone reveal tail
lp = filt(mus, 'low', 900, 2); w = np.zeros(N); w[:T(1.95)] = 1; w[T(B(38)):T(B(48))] = 1; w = uniform_filter1d(w, int(.05 * SR)); mus = mus * (1 - w)[:, None] + lp * w[:, None]
Bx = Bus(D)                                                       # effects bus (voice and music are added after the 12 dB check)
P = lambda name, t, g=0, pan=0, **k: Bx.put(S(name, **k), t, g, pan)
b = lambda n: B(n)
# --- hook: the slab's edge light ignites, a light sweep crosses it, the prompt types, Enter cracks it, the drop shatters it toward camera
GL = lambda: S('glass_on_stone', thr=-30)                         # a quiet library recording: gained hard below
Bx.put(S('power_down')[::-1][-int(.45 * SR):], -.4, -10); P('impact_punch', .03, -16, dur=.3); Bx.put(pitch(S('glass_ring', dur=1.0), .7), .04, -16)
P('whoosh_fast', .1, -20, .3, dur=.5)
kt = S('keyboard_typing_long', dur=1.3); Bx.put(filt(kt, 'high', 300), .28, -10, .1)
P('mouse_click', 1.62, -8, dur=.15); P('riser_short', 2.0 - 1.0, -14, lead=False)
Bx.put(pitch(GL(), 1.25), 1.64, 4, -.2); Bx.put(pitch(S('glass_ring', dur=.8), 1.6), 1.66, -18, .2)       # the crack
for k_, (r_, dt_, g_, pn_) in enumerate([(.82, 0, 10, 0), (1.0, .025, 8, -.4), (1.3, .06, 6, .4), (1.7, .11, 2, -.2), (2.2, .2, -2, .3)]):
    Bx.put(pitch(GL(), r_), 2.0 + dt_, g_, pn_)                                                   # the shatter: one glass hit, layered + pitched
for r_, t_ in [(2.0, 2.06), (2.6, 2.3), (3.1, 2.55)]: Bx.put(pitch(S('glass_ring', dur=1.0), r_), t_, -17, .25)   # falling-shard tinkles
P('impact_deep', 2.0, -4); P('braam', 2.0, -12, dur=1.6); P('whoosh_heavy', 1.82, -14, dur=.5); P('whoosh_heavy', 2.02, -12, dur=.8)
for t in [b(1), b(2)]: P('impact_punch', t, -12, dur=.4)
# --- image
P('tape_rewind', B(3), -10, dur=.5)
Bx.put(filt(S('keyboard_typing_long', dur=1.0), 'high', 300), B(4) + .1, -12, -.1)
P('mouse_click', B(7) - .22, -9, dur=.15)
for i in range(4): P('camera_shutter', B(7) + i * .11, -12 - i, (i - 1.5) * .3, dur=.25)
P('mouse_click', B(10), -8, dur=.15); P('whoosh_fast', B(10) + .02, -9, dur=.5)
# unlocks: a short sting + a low punch
# unlocks: the 3D padlock pops in 0.2 s early, its shackle snaps open on the beat (metal snap + low click + spark tick + a softer sting)
for n in [11, 16, 35, 48, 59, 70]:                                # v4: AI EDITING unlocks after the EDITED reveal (b35)
    P('whoosh_fast', b(n) - .2, -20, dur=.25); Bx.put(pitch(S('stamp', dur=.3), 1.45), b(n), -9); Bx.put(pitch(S('mouse_click', dur=.15), .55), b(n), -7)
    Bx.put(pitch(S('glass_ring', dur=.5), 3.0), b(n) + .02, -22, .3); P('success_sting', b(n) + .05, -16, dur=.9); P('impact_punch', b(n), -14, dur=.35)
# --- video
P('mouse_click', B(13), -8, dur=.15); P('whoosh_heavy', B(13), -10, dur=.9); P('glass_ring', B(13) + .05, -20, dur=1.2)
for n in [17, 18.42, 19.5]: P('card_flip', b(n), -16, dur=.3)
P('impact_punch', b(19), -15, dur=.3)
# --- edit
# v4: drop -> 5 numbered steps (one tick + its own sound each) -> EDITED reveal
ES = lambda k: B(25 + k * 1.75)
P('impact_deep', B(22), -12, dur=.6); P('upload_whoosh', B(23) - .45, -10, dur=.6); P('box_lid_set_down', B(23), -6, dur=.5)
for i in range(5): Bx.put(pitch(S('mouse_clicks', dur=.12), 1 + .08 * i), ES(i), -11, .2)
for d in [0, .28, .56]: Bx.put(pitch(S('camera_shutter', dur=.2), 1.2), ES(0) + d, -15, -.2)          # 1 cut pauses: three jump cuts
P('whoosh_fast', ES(1) - .04, -14, dur=.35); P('impact_punch', ES(1), -13, dur=.35)                  # 2 zoom punch
for d in [0, .22]: P('card_flip', ES(2) + d, -16, dur=.25)                                             # 3 captions pop
Bx.put(filt(S('whoosh_fast', dur=.5), 'high', 500), ES(3), -14, .3)                                     # 4 colour wipe
P('whoosh_fast', ES(4), -16, -.3, dur=.35)                                                              # 5 title slides in
P('whoosh_fast', ES(5) - .05, -9, dur=.6); P('impact_punch', ES(5), -9, dur=.4); P('message_send', ES(5) + .05, -15, dur=.6)
P('impact_punch', B(25 + 5 * 1.75) + 1.1, -15, dur=.3); P('impact_punch', b(37), -15, dur=.3)
# --- voice clone
P('power_down', B(38) - .05, -12, dur=.6); P('impact_deep', MK['never'], -8, dur=1.0); P('heartbeat', B(38) + .2, -20, dur=1.8)
P('card_flip', B(45), -12, dur=.3); P('riser_short', b(48) - 1.0, -14, lead=False)
P('whoosh_fast', [c for c in C['CAPS'] if c['id'] == 'l4'][0]['words'][1]['show'], -16, dur=.35)   # v4: the clone card slides in
# --- dubbing
for t in [MK['ar'] - .18, MK['es'] - .18]: P('whoosh_fast', t, -10, dur=.5); P('card_flip', t + .1, -16, dur=.3)
# --- clipping
P('whoosh_heavy', B(60), -14, dur=.6); Bx.put(filt(S('tape_rewind', dur=1.6), 'high', 600), B(60) + .2, -20)
for i in range(5): P('gameshow_tick', B(63.5) + i * BEAT * .5, -14, (i - 2) * .25, dur=.25)
for i in range(5): P('whoosh_fast', B(67) + i * .09, -15, (i - 2) * .3, dur=.4)
P('impact_punch', B(67) + .5, -12, dur=.4)
# --- rapid fire
starts = [B(72), MK['motion'], MK['brand'], MK['format']]
t = B(72); k = 0
while t < B(82) - .05:
    P('camera_shutter' if k % 2 else 'whoosh_fast', t, -16, .3 if k % 2 else -.3, dur=.25); t += BEAT * .5; k += 1
for s in starts: P('impact_punch', s, -12, dur=.35)
# 7/7: seven tiles whoosh in and SLAM into the Era mark (layered heavy slam)
for i in range(7): P('whoosh_fast', B(82) - .5 + i * .05, -17, (i - 3) * .25, dur=.4)
P('riser_short', B(82) - 1.0, -12, lead=False); P('impact_deep', B(82), -4, dur=1.4); P('braam', B(82), -11, dur=1.4)
Bx.put(pitch(S('fail_thud', dur=.8), .8), B(82), -3); Bx.put(pitch(S('box_lid_set_down', dur=.5), .5), B(82), -4); P('crowd_cheer_street', B(82) + .05, -22, dur=1.1)
for t_ in [42.7, 44.6, 46.5, 48.4, 50.2]: Bx.put(pitch(S('glass_ring', dur=1.2), 1.5), t_, -26, .2)      # end card: the light sweeps over the mark
# --- end card
# v4: no email form and no URL: chips pop in on the half-beat, JOIN THE WAITLIST slams, LINK IN BIO pops, soft punches while it holds
P('whoosh_heavy', B(84), -12, dur=.8); P('notification_chime', MK['spots'] - .1, -16, dur=.8)
for i in range(7): Bx.put(pitch(S('mouse_click', dur=.12), 1.1 + .05 * i), 43.0 + i * BEAT * .5, -17, (i % 2 - .5) * .4)
P('whoosh_fast', MK['join'] - .06, -12, dur=.4); P('impact_punch', MK['join'], -10, dur=.4); P('message_send', MK['join'] + .3, -14, dur=.6)
for t_ in [43.48, 44.45, 46.05, 47.15, 48.15, 49.15, 50.15]: P('impact_punch', t_, -20, dur=.3)
# voice >= 12 dB over music + effects, per phrase (two passes; smooth gain dips on the background only)
bgx = mus + Bx.x
for _ in range(3):
    gg = np.zeros(N)
    for a, b_, txt in segs:
        need = (rms(bgx, a, b_)) - (rms(vo, a, b_) - 12.6)
        if need > 0: i, j = T(a - .12), T(b_ + .12); gg[i:j] = np.minimum(gg[i:j], -need)
    gg = uniform_filter1d(gg, int(.06 * SR)); bgx = bgx * db(gg)[:, None]
x = st(vo) + bgx; n = int(.5 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
pre = x.copy(); x, Lu, TP = master(x); sf.write(WORK + '/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pyln.Meter(SR).integrated_loudness(pre)
out = [f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP (pre-encode)', f'{"phrase":44s} voice  music+sfx  margin (dB RMS over the phrase)']; mn = 99
for a, b_, txt in segs: v, m = rms(vo, a, b_), rms(bgx, a, b_); mn = min(mn, v - m); out.append(f'{txt[:42]:44s} {v + k:5.1f}  {m + k:7.1f}  {v - m:5.1f}')
out.append(f'smallest voice-over-(music+effects) margin {mn:.1f} dB'); open(FILM + '/notes/mix-report-v4.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
