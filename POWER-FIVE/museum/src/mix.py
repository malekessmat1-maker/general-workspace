#!/usr/bin/env python3
"""THE MUSEUM OF DEAD VIDEOS soundtrack -> /dev/shm/five-museum/mix.wav
Dead wing: Satie's Gymnopedie No. 1 (Kevin MacLeod's recording) slowed so one bar = one exhibit (2.8 s), gallery room tone, soft footsteps on every glide.
The footsteps are low-passed slices of the recorded stamp / impact_punch / heartbeat thuds: no synthesis.
New wing: "Lobby Time" enters on its bar line as the camera crosses the threshold (TC); picture events after that sit on its beat grid."""
import json, sys, os, subprocess, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(R + '/production/cues.json')); D = C['D']; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3'); TCx = C['TC']
# room tone, looped with overlaps
rt = S('room_tone'); n = len(rt); x = int(.25 * SR); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); room = np.zeros((int((D + 2) * SR), 2)); i = 0
while i + n < len(room): room[i:i + n] += rt * w[:, None]; i += n - x
B.put(fade(room[:int(D * SR)], .8, 1.0), 0, -27)
# Gymnopedie, slowed (bar 2.34 s -> 2.8 s), bar lines on the exhibit arrivals (4.0 + 2.8 k)
os.makedirs(SHM, exist_ok=True); g = SHM + '/gym_slow.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', MUSIC + '/Gymnopedie_No_1.mp3', '-t', '40', '-af', f'atempo={2.34 / 2.8:.5f}', '-ar', str(SR), g], check=True)
gy = load(g); off = 0.012 * 2.8 / 2.34 + 2.8 - 1.2                       # stretched-source time at film 0, so a bar line lands on 1.2 s, 4.0 s, 6.8 s ...
B.put(fade(cut(gy, off, off + TCx + .25), .7, .9), 0, -1.5)
# footsteps
th1 = filt(cut(S('impact_punch'), 0, .16), 'low', 420, 4); th2 = filt(cut(S('stamp'), 2.15, 2.33), 'low', 500, 4); th3 = filt(cut(S('heartbeat'), 0, .14), 'low', 300, 4)
def step(t, g, k): a = fade((th1, th2, th3)[k % 3] * 1.0, .002, .06); B.put(pitch(a, (.92, 1.0, 1.07)[k % 3]), t, g, pan=(-.25, .25)[k % 2])
k = 0
for i in range(6):
    a = C['A0'] + C['BAR'] * i
    for dt in (.12, .62, 1.08): step(a + dt, -19, k); k += 1
for t in np.arange(C['DOOR'] + .25, TCx + .1, .5): step(t, -17, k); k += 1
for a in C['A']:
    for dt in (.15, .62): step(a + dt, -23, k); k += 1
# threshold: air, then the new music on its bar line
B.put(fade(S('dust_gust'), .3, .5), TCx - 1.0, -17); B.put(fade(S('whoosh_heavy'), .01, .3), TCx - .12, -13); B.put(S('impact_deep'), TCx, -6)
lb = load(MUSIC + '/Lobby_Time.mp3'); L0 = 0.015 + 4 * .469 - .01
B.put(fade(cut(lb, L0, L0 + (D - TCx)), .008, 1.6), TCx - .01, -3.0)
# the reserved frame lights up; closing lines
gr = S('glass_ring')[int(.117 * SR):]; B.put(fade(pitch(gr, 1.26), .002, .5), C['LIT'], -12); B.put(S('impact_deep'), C['LIT'], -7); B.put(fade(cut(S('mouse_click'), .27, .4), .001, .02), C['LIT'] - .03, -8)
B.put(fade(S('impact_punch'), .001, .2), C['TEXT'], -13); B.put(S('impact_deep'), C['URL'], -6); B.put(fade(S('impact_punch'), .001, .2), C['SMALL'], -15)
x = B.x; x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
x, L, TP = master(x); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
seg = lambda a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {L:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: dead wing {seg(0, C["DOOR"]):.1f} door {seg(C["DOOR"], TCx):.1f} new wing {seg(TCx, C["A"][2]):.1f} close {seg(C["A"][2], D):.1f}')
