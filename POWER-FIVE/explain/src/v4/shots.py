#!/usr/bin/env python3
"""v4 ("more fire") shot list, hits and music map. Same voice, word list and caption-safety rules as v3 (production/v3_words.json).
About half the picture is POWER's own finished work; stock only for literal lines (scroll, phone, writing, studio, camera, hourglass, sky).
Music ("Trap Beat Banger With Rolling Hi-Hats", Alex Morgan, CC BY 4.0, 145 BPM): frame 1 = track bar 56 (its full return), filtered down
under "because our mission is simple.", a riser under "No good idea should ever", then the DROP (bar-line splice to track bar 32) on "die" (33.52 s,
a beat of the same grid); a bar-line splice to track bar 79 so the track's own ending hits at 41.79 s under the end card. -> production/v4_shots.json"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
B = 60 / 145; TP = -0.007; tb = lambda bar: bar * 4 * B + TP; A = lambda k: round(k * B, 4)
DROP = A(81); SB = lambda k: round(DROP + k * B, 4); SPL2 = SB(12); END_HIT = round(SPL2 + tb(81) - tb(79), 3); D = round(END_HIT + 1.45, 3)
WDS = json.load(open(R + '/production/v3_words.json')); sh = lambda i: WDS[i]['show']
LCF = 'level-complex-full'; ILF = 'iman-luxury-full'; BTB = 'btb-ep2-full'; LC_CROP = [57, 64, 1166, 656]
# clips: name -> [file, t0, frames, crop, (w, h)]   (portfolio sequences used inside set pieces)
CLIPS = dict(re=['robert-edit', 1.0, 60, None, (1280, 720)], rr=['robert-raw', 1.0, 60, None, (1280, 720)], le=['luke-edit', 0.2, 150, None, (720, 1280)],
             re2=['robert-edit', 6.3, 80, None, (1280, 720)], lcf=[LCF, 16.3, 80, LC_CROP, (1280, 720)], btbh=[BTB, 0.3, 80, None, (1280, 720)],
             btbv=[BTB, 23.0, 80, None, (1280, 720)], ilv=[ILF, 27.0, 80, None, (1280, 720)],
             c1=['robert-edit', 3.0, 1, None, (1280, 720)], c2=[ILF, 27.8, 1, None, (1280, 720)], c3=[LCF, 1.6, 1, LC_CROP, (1280, 720)], c4=[BTB, 24.0, 1, None, (1280, 720)],
             c5=['luke-edit', 4.0, 1, None, (720, 1280)], c6=[LCF, 9.0, 1, LC_CROP, (1280, 720)], c7=['robert-edit', 9.0, 1, None, (1280, 720)], c8=[BTB, 57.0, 1, None, (1280, 720)])
# shots: [start, kind, source, src_in, ex]   kinds: v (footage, full frame; stock or POWER's portfolio), g (green screen + our UI), snap, split, tri, tall, x (graphic)
S = [
 [A(0),    'v', 'robert-edit', 1.0, dict(tr='cut', own=1)],
 [A(.5),   'v', LCF, 3.75, dict(tr='whip', own=1, crop=LC_CROP)],
 [A(1),    'tall', 'le', 1.8, dict(tr='whip', own=1)],
 [A(1.5),  'v', ILF, 27.3, dict(tr='whip', own=1)],
 [A(2.5),  'v', BTB, 23.2, dict(tr='zoomthru', own=1)],
 [A(4.5),  'v', LCF, 8.8, dict(tr='spin', own=1, crop=LC_CROP)],
 [A(6),    'v', ILF, 1.0, dict(tr='whip', own=1)],
 [A(7.5),  'v', 'mixkit-2948', 3.0, dict(tr='burn')],
 [A(9.5),  'v', BTB, 9.2, dict(tr='zoomthru', own=1)],
 [A(11.5), 'v', 'mixkit-49647', 4.0, dict(tr='whip')],
 [A(14.5), 'v', ILF, 34.3, dict(tr='glitch', own=1, matte=1)],
 [A(17),   'g', 'coverr-scrolling-on-green-screen-iphone-2240', 0.6, dict(tr='whip', ui='feed', stop=A(18))],
 [A(19.5), 'v', 'mixkit-99910', 1.0, dict(tr='burn', crop=[700, 120, 1080, 607])],
 [A(22),   'v', 'mixkit-50765', 4.6, dict(tr='whip')],
 [A(25),   'v', BTB, 28.4, dict(tr='zoomthru', own=1)],
 [A(27),   'v', 'mixkit-41271', 0.4, dict(tr='spin')],
 [A(29),   'v', 'mixkit-49644', 1.0, dict(tr='whip')],
 [A(31),   'snap', 'rr', 0, dict(tr='burn', own=1, snap=sh(42), to='re', matte=1)],
 [A(33),   'split', 're2', 0, dict(tr='zoomthru', own=1, right='lcf', right2='btbh', swap=sh(49))],
 [A(39),   'tri', 'le', 0, dict(tr='whip', own=1, phones=[['le', A(39) + .03], ['re2', sh(53)], ['btbv', sh(54)]], all=sh(56))],
 [A(45.5), 'v', BTB, 55.6, dict(tr='glitch', own=1)],
 [A(48.5), 'tall', 'le', 3.8, dict(tr='spin', own=1, fx='captions')],
 [A(51),   'x', '3d', 0, dict(tr='zoomthru', bg='c6')],
 [A(53.5), 'v', 'coverr-freelancer-reviews-a-to-do-list-free-stock-video-coverr-8793', 1.0, dict(tr='whip', fx='calendar')],
 [A(56.5), 'v', 'coverr-freelancer-reviews-a-to-do-list-free-stock-video-coverr-8793', 11.0, dict(tr='zoomthru')],
 [A(59.5), 'g', 'mixkit-100069', 2.0, dict(tr='spin', ui='notif')],
 [A(62.5), 'v', 'mixkit-1793', 2.3, dict(tr='whip', fy=.97)],
 [A(64),   'g', 'mixkit-100085', 2.0, dict(tr='burn', ui='upload', crop=[420, 250, 1040, 585])],
 [A(66),   'v', 'mixkit-28901', 2.0, dict(tr='zoomthru', speed=3.0)],
 [A(67.5), 'v', LCF, 0.4, dict(tr='whip', own=1, crop=LC_CROP)],
 [A(70),   'x', 'cards', 0, dict(tr='spin', own=1)],
 [A(73),   'v', 'mixkit-49644', 8.6, dict(tr='burn', speed=.5, slow=1)],
 [sh(100), 'v', 'mixkit-4829', 1.0, dict(tr='zoomthru', big=1)],
 [DROP,    'v', 'mixkit-50160', 4.0, dict(tr='glitch', big=1)],
 [SB(3),   'x', 'mark', 0, dict(tr='zoomthru')],
 [SB(5),   'x', 'end', 0, dict(tr='burn', bg='mixkit-49647', bgsrc=12.0)],
]
for k, s in enumerate(S): s.insert(1, round(S[k + 1][0] if k + 1 < len(S) else D, 4))
# full-screen slams (word indices) and the big moments
SLAMS = [[23], [25], [42], [66], [79], [90, 91], [93], [105]]
RED_FLASH = [sh(1), sh(42), DROP, sh(110)]
YEL = {1, 23, 25, 28, 33, 35, 38, 40, 42, 44, 50, 60, 63, 66, 68, 71, 86, 90, 91, 93, 97, 100, 101, 102, 105, 108, 110, 111}
slam_ids = {i for g in SLAMS for i in g}
HITS = [dict(t=sh(g[0]), kind='slam') for g in SLAMS] + [dict(t=sh(i), kind='key') for i in sorted(YEL - slam_ids)] + [dict(t=0.0, kind='drop'), dict(t=DROP, kind='drop'), dict(t=sh(110), kind='slam')]
# speed ramps: fast, slow-mo at the shot's first key word, fast again (POWER clips and stock alike; not on graphics/composites)
for k, s in enumerate(S):
    t0, t1, kind = s[0], s[1], s[2]
    if kind != 'v' or s[5].get('slow') or s[5].get('speed'): continue
    keys = [h['t'] for h in HITS if t0 + .12 < h['t'] < t1 - .1]
    if keys: s[5]['ramp'] = keys[0]
MUSIC = dict(file='assets/music/Trap_Beat_Banger.mp3', B=B, segs=[[0, DROP, tb(56)], [DROP, SPL2, tb(32)], [SPL2, D, tb(79)]], end_hit=END_HIT, drop=DROP,
             mission=[S[[k for k, s in enumerate(S) if s[5].get('slow')][0]][0], sh(100)])
json.dump(dict(D=D, FPS=30, B=B, shots=S, clips=CLIPS, slams=SLAMS, red=RED_FLASH, hits=HITS, yel=sorted(YEL), MUSIC=MUSIC), open(R + '/production/v4_shots.json', 'w'), indent=1)
if __name__ == '__main__':
    own = sum(s[1] - s[0] for s in S if s[5].get('own')); print(f'D {D}  shots {len(S)}  POWER footage {own:.1f} s of {S[-1][0]:.1f} s before the end card ({100 * own / S[-1][0]:.0f}%)')
    for s in S: print(f"{s[0]:6.2f}-{s[1]:6.2f} ({s[1]-s[0]:.2f}) {s[2]:5s} {s[3][:26]:26s} {s[5].get('tr')} {'ramp@%.2f' % s[5]['ramp'] if 'ramp' in s[5] else ''}")
