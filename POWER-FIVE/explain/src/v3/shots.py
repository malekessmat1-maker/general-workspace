#!/usr/bin/env python3
"""v3 shot list and music map, built on the cleaned voice's word timings (production/v3_words.json) and the music's beat grid
("Trap Beat Banger With Rolling Hi-Hats", 145.00 BPM, beat 0.413793 s). Film 0 = the first word = the track's bar 56 downbeat (its full return).
Segment A: film 0-32.23 plays track 92.683 s on; at "No good idea" (32.23) a bar-line splice to track bar 32 (the drop after its breakdown);
at 37.61 (13 beats later) a splice to track bar 79 so the track's own ending (bar 81, 134.06 s) lands at 40.92 and rings out.
Cuts are on that beat grid (whole or half beats), placed just before the phrase they illustrate. -> production/v3_shots.json"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
B = 60 / 145; TP = -0.007; tb = lambda bar: bar * 4 * B + TP
A = lambda k: round(k * B, 4)                      # segment A beat k
SPL1 = 32.23; SB = lambda k: round(SPL1 + k * B, 4)
SPL2 = SB(13)
D = round(SPL2 + (tb(81) - tb(79)) + 1.45, 3)       # track end hit + its ring-out
# [start, clip, src_in, speed, kind, extra]; kind: v = stock video full frame, g = green-screen composite, p = portfolio, x = graphic scene
S = [
 [A(0),    'mixkit-49646', 2.0, 1.0, 'v', dict(mark=1, dark=.55, look='hook')],
 [A(2.5),  'mixkit-41272', 0.4, 1.0, 'v', {}],
 [A(4.5),  'mixkit-44074', 2.0, 1.0, 'v', {}],
 [A(7.5),  'mixkit-41269', 17.5, 1.0, 'v', {}],
 [A(9.5),  'mixkit-2948',  3.0, 1.0, 'v', {}],
 [A(11.5), 'mixkit-49647', 4.0, 1.0, 'v', {}],
 [A(14.5), 'mixkit-50768', 6.0, 1.0, 'v', {}],
 [A(16),   'coverr-scrolling-on-green-screen-iphone-2240', 0.6, 1.0, 'g', dict(ui='feed', stop=A(18))],
 [A(19.5), 'mixkit-39849', 0.0, 1.0, 'v', {}],
 [A(22),   'mixkit-50765', 4.6, 1.0, 'v', {}],
 [A(25),   'mixkit-99910', 1.0, 1.0, 'v', dict(crop=[700, 120, 1080, 607])],
 [A(27),   'mixkit-41271', 0.4, 1.0, 'v', {}],
 [A(29),   'mixkit-49644', 1.0, 1.0, 'v', {}],
 [A(31),   'rr', 1.0, 1.0, 'p', dict(snap=A(32), to='re')],
 [A(33),   'mixkit-51602', 2.0, 1.0, 'g', dict(ui='clip', clip='il')],
 [A(36),   'mixkit-44049', 2.0, 1.0, 'v', {}],
 [A(37.5), 'lc', 0.6, 1.0, 'p', {}],
 [A(39),   'mixkit-42621', 3.0, 1.0, 'g', dict(ui='clip', clip='le')],
 [A(42),   'le', 1.5, 1.0, 'p', dict(tall=1)],
 [A(45.5), 'mixkit-41274', 0.5, 1.0, 'v', dict(fx='motion')],
 [A(48.5), 'mixkit-41272', 2.4, 1.0, 'v', dict(fx='captions')],
 [A(51),   'mixkit-44074', 9.0, 1.0, 'v', dict(fx='3d', dark=.7)],
 [A(53.5), 'coverr-freelancer-reviews-a-to-do-list-free-stock-video-coverr-8793', 1.0, 1.0, 'v', dict(fx='calendar')],
 [A(56.5), 'mixkit-28886', 3.0, 1.0, 'v', {}],
 [A(59.5), 'mixkit-100069', 2.0, 1.0, 'g', dict(ui='notif')],
 [A(62.5), 'mixkit-1793', 2.3, 1.0, 'v', dict(fy=.97)],
 [A(64),   'mixkit-100085', 2.0, 1.0, 'g', dict(ui='upload', crop=[420, 250, 1040, 585])],
 [A(66),   'mixkit-28901', 2.0, 3.0, 'v', dict(fx='clock')],
 [A(68),   'mixkit-101213', 3.0, 2.5, 'v', dict(fx='clock')],
 [A(70),   'revisions', 0, 1.0, 'x', {}],
 [A(73),   'mixkit-49644', 8.6, .5, 'v', dict(slow=1)],
 [SB(0),   'mixkit-4829', 1.0, 1.0, 'v', dict(big=1)],
 [SB(3),   'mixkit-50160', 4.0, 1.0, 'v', dict(big=1)],
 [SB(6),   'mark', 0, 1.0, 'x', {}],
 [SB(8),   'end', 0, 1.0, 'x', dict(bg='mixkit-49647', bgsrc=12.0)],
]
for k, s in enumerate(S): s.insert(1, round(S[k + 1][0] if k + 1 < len(S) else D, 4))
MUSIC = dict(file='assets/music/Trap_Beat_Banger.mp3', B=B, segs=[[0, SPL1, tb(56)], [SPL1, SPL2, tb(32)], [SPL2, D, tb(79)]], end_hit=round(SPL2 + tb(81) - tb(79), 3))
json.dump(dict(D=D, FPS=30, B=B, shots=S, MUSIC=MUSIC), open(R + '/production/v3_shots.json', 'w'), indent=1)
if __name__ == '__main__':
    print('D', D, 'shots', len(S))
    for s in S: print(f'{s[0]:6.2f}-{s[1]:6.2f} ({s[1]-s[0]:.2f}) {s[2]} {s[5]}')
