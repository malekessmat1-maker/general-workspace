#!/usr/bin/env python3
"""MUSEUM v2 soundtrack -> /dev/shm/five-museum2/mix.wav
Dead wing: Satie's Gymnopedie No. 1 (Kevin MacLeod's recording) at its ORIGINAL speed (no time-stretch in v2): the picture was re-timed to the piano instead,
one exhibit every four beats (3.12 s). Room tone, soft footsteps (low-passed slices of recorded thuds) on the glides.
The door: the piano is pulled down under a rising air sound, a beat of near-silence on NEW WING, then a whoosh and "Lobby Time" drops on its bar line at the threshold (TC),
3 dB hotter than in v1, with a gallery crowd bed (the recorded subway ambience, band-limited) and phone-camera shutters.
Prints an artefact check for the piano (it is bit-for-bit the decoded source, placed) and a beat check for the wing."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(CUES)); D = C['D']; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3'); TCx = C['TC']; DR = C['DOOR']; b = C['BEAT']
rt = S('room_tone'); n = len(rt); x = int(.25 * SR); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); room = np.zeros((int((D + 2) * SR), 2)); i = 0
while i + n < len(room): room[i:i + n] += rt * w[:, None]; i += n - x
B.put(fade(room[:int(D * SR)], .8, 1.0), 0, -14)
# Gymnopedie: beats at 0.01 + 0.78 k in the source. Film arrivals (A0 + G + P i = 2.7 + 3.12 i) land on source beats when the source starts 0.43 s in.
gy = load(MUSIC + '/Gymnopedie_No_1.mp3'); OFF = 0.01 + 4 * GB - (A0 + G); seg = cut(gy, OFF, OFF + DR + TURN + .9)
g = np.ones(len(seg)); i0 = int((DR + .1) * SR); g[i0:] = np.linspace(1, 0, len(seg) - i0) ** 1.5; B.put(fade(seg * g[:, None], .5, .05), 0, +1.0)
th1 = filt(cut(S('impact_punch'), 0, .16), 'low', 420, 4); th2 = filt(cut(S('stamp'), 2.15, 2.33), 'low', 500, 4); th3 = filt(cut(S('heartbeat'), 0, .14), 'low', 300, 4)
def step(t, g, k): B.put(pitch(fade((th1, th2, th3)[k % 3], .002, .06), (.92, 1.0, 1.07)[k % 3]), t, g, pan=(-.25, .25)[k % 2])
k = 0
for i in range(5):
    for dt in (.1, .45): step(A0 + P * i + dt, -18, k); k += 1
for dt in (.15, .5): step(DR + dt, -17, k); k += 1
# the door event: air rises, a held breath on NEW WING, whoosh, drop
tp = DR + TURN + HOLD
B.put(fade(pitch(S('riser_long'), .7)[:int(2.2 * SR)], 1.2, .03), TCx - 2.25, -15); B.put(fade(S('dust_gust'), .3, .4), tp - .3, -13); B.put(fade(S('whoosh_heavy'), .01, .3), TCx - .16, -6); B.put(fade(pitch(S('whoosh_fast'), .8), .01, .2), TCx - .3, -9)
B.put(S('impact_deep'), TCx, 0); B.put(fade(filt(cut(S('braam'), 0, 1.6), 'high', 80), .002, 1.1), TCx, -13)
lb = load(MUSIC + '/Lobby_Time.mp3'); L0 = 0.015 + 4 * .469 - .01; B.put(fade(cut(lb, L0, L0 + (D - TCx)), .006, 1.4), TCx - .01, 0.0)
# the crowd in the new wing, phones up
sa = S('subway_ambience'); crowd = filt(filt(np.concatenate([fade(sa, .15, .15)] * 12), 'high', 250), 'low', 3500); B.put(fade(crowd[:int((D - TCx + .8) * SR)], 1.0, 1.2), TCx - .8, -24)
sh = fade(S('camera_shutter')[int(.85 * SR):int(1.12 * SR)], .001, .05)
for q, pan in ((TCx + 1.1, -.5), (TCx + 2.4, .4), (C['A'][0] + .9, .6), (C['A'][1] + 1.2, -.6), (C['A'][2] + .8, .3), (C['A'][2] + 1.9, -.4), (C['A'][3] + .2, .5)): B.put(pitch(sh, 1.1 + .1 * pan), q, -19, pan=pan)
for a in C['A'][:3]:
    for dt in (.1, .4): step(a + dt, -24, k); k += 1
for dt in (.1, .4, .75): step(C['A'][3] + dt, -24, k); k += 1
# reserved frame lights; the ticket lands
gr = S('glass_ring')[int(.117 * SR):]; B.put(fade(pitch(gr, 1.26), .002, .5), C['LIT'], -12); B.put(S('impact_deep'), C['LIT'], -6); B.put(fade(cut(S('mouse_click'), .27, .4), .001, .02), C['LIT'] - .03, -8)
B.put(fade(S('whoosh_fast')[:int(.45 * SR)], .01, .1), C['TICK'] - .1, -10); B.put(fade(cut(S('stamp'), 2.15, 2.7), .002, .1), C['TICK'] + .42, -5); B.put(S('impact_deep'), C['TICK'] + .42, -5)
x = B.x; x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
x, Lu, TP = master(x); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: dead wing {sg(0, DR):.1f} hold on the sign {sg(tp - 1.0, tp):.1f} drop {sg(TCx, TCx + 2):.1f} new wing {sg(TCx, C["A"][3]):.1f} close {sg(C["A"][3], D):.1f}')
from analyze import flux; from scipy.signal import resample_poly as rp
m = rp(x.mean(1), 22050, SR); oe, fps = flux(m, 250)
best = max(((np.mean([oe[int((t + s) * fps)] for t in np.arange(TCx + b, D - 2, b)]), s) for s in np.arange(-.12, .12, .004)))
mg = rp(seg.mean(1), 22050, SR); og, _ = flux(mg, 250); arr = [A0 + G + P * i for i in range(5)]
bg = max(((np.mean([og[int((t + s) * fps)] for t in arr]), s) for s in np.arange(-.2, .2, .004)))
print(f'piano: no time-stretch applied (ratio 1.000); exhibit arrivals vs piano bass/chord onsets: best-fit offset {bg[1] * 1000:+.0f} ms | wing beat grid from TC: best-fit offset {best[1] * 1000:+.0f} ms')
