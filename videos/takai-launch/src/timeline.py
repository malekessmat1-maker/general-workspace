"""TAKAI launch film: edit decision list. Times in seconds on the output timeline (30 fps).
Music = Bamboo Forest (Taiko Drums Trailer), edited: [0, 24.0] + [25.5, 41.09] + [85.55, 104.6].
Cut points sit on the track's taiko onsets (see notes/music_map.md)."""
W = '/home/user/tools/takai-work'
MK = W + '/clips/mk/'; PX = W + '/clips/px/'; WEB = W + '/web/'
MOB = WEB + 'takai-mob-show.webm'

# c = (cx0, cy0, cx1, cy1) normalised centre in source; z = (z0, z1) zoom; sp = speed or [(u, speed), ...]
# v = 9:16 override; mode 'full' (full bleed) or 'win' (4:5 window, type lives in the bands)
SHOTS = [
 # ---- ACT 1: THE ROAD (threat)
 dict(t=0.00, src=MK+'50990.mp4', ss=7.4, sp=[(0, 1.6), (0.55, 0.9), (1, 1.4)], z=(1.06, 1.18), c=(.5, .5, .5, .5), g=dict(exp=-0.1), tr='black',
      v=dict(mode='full', src=MK+'50990.mp4', c=(.5, .5, .5, .5))),
 dict(t=2.22, src=MK+'28112.mp4', ss=1.6, sp=0.8, z=(1.04, 1.12), c=(.45, .55, .5, .55), g=dict(exp=0.1), tr='whip',
      v=dict(mode='win', c=(.42, .55, .45, .55))),
 dict(t=3.30, src=PX+'px1295.mp4', ss=0.95, sp=[(0, 1.0), (0.4, 0.35), (1, 0.35)], z=(1.3, 1.45), c=(.5, .7, .5, .72), g=dict(exp=-1.2, sat=0.4, warm=-0.08), tr='flash',
      v=dict(mode='win', c=(.5, .6, .5, .62))),
 dict(t=4.39, src=MK+'63.mp4', ss=1.0, sp=0.7, z=(1.05, 1.12), c=(.55, .5, .5, .5), g=dict(sat=0.8), tr='cut',
      v=dict(mode='win', c=(.62, .5, .55, .5))),
 dict(t=5.49, src=MK+'4331.mp4', ss=4.2, sp=0.9, z=(1.02, 1.1), c=(.5, .55, .5, .5), g=dict(), tr='cut',
      v=dict(mode='win', c=(.4, .55, .45, .55))),
 dict(t=6.58, src=MK+'20447.mp4', ss=3.0, sp=1.0, z=(1.0, 1.08), c=(.5, .5, .5, .5), g=dict(exp=0.15), tr='cut',
      v=dict(mode='win', c=(.4, .5, .45, .5))),
 dict(t=7.67, src=MK+'49.mp4', ss=3.3, sp=0.9, z=(1.0, 1.1), c=(.62, .6, .62, .6), g=dict(exp=-0.9), tr='cut',
      v=dict(mode='win', c=(.66, .6, .66, .6))),
 # ---- ACT 2: THE CRAFT
 dict(t=8.76, src=PX+'px120496.mp4', ss=8.4, sp=[(0, 0.5), (1, 0.8)], z=(1.12, 1.02), c=(.5, .5, .5, .5), g=dict(exp=0.1), tr='flash',
      v=dict(mode='win', c=(.5, .5, .5, .5))),
 dict(t=10.41, src=PX+'px75267.mp4', ss=0.6, sp=0.55, z=(1.04, 1.16), c=(.55, .45, .6, .5), g=dict(sat=0.6), tr='whip',
      v=dict(mode='win', c=(.55, .45, .6, .5))),
 dict(t=12.03, src=MK+'30148.mp4', ss=14.0, sp=1.0, z=(1.0, 1.06), c=(.55, .4, .55, .4), g=dict(exp=-0.15), tr='flash',
      v=dict(mode='win', c=(.55, .45, .55, .45))),
 dict(t=13.12, src=MK+'4404.mp4', ss=1.0, sp=1.0, z=(1.02, 1.08), c=(.5, .5, .5, .5), g=dict(exp=-0.1), tr='cut',
      v=dict(mode='win', c=(.5, .5, .5, .5))),
 dict(t=14.21, src=MK+'4109.mp4', ss=2.0, sp=0.8, z=(1.1, 1.0), c=(.45, .5, .45, .5), g=dict(), tr='cut',
      v=dict(mode='win', c=(.42, .5, .42, .5))),
 dict(t=15.32, src=MOB, ss=5.38, sp=0.8, z=(1.0, 1.06), c=(.5, .52, .5, .5), g=dict(exp=-0.2), tr='cut',
      v=dict(mode='full', c=(.5, .5, .5, .5))),
 # ---- ACT 3: THE ARMOUR (install craft: wet sheen, finishing; TAKAI's own booth demo)
 dict(t=16.39, src=MK+'47588.mp4', ss=0.6, sp=0.8, z=(1.08, 1.16), c=(.38, .55, .34, .55), g=dict(exp=-0.1), tr='whip',
      v=dict(mode='win', c=(.36, .55, .33, .55))),
 dict(t=17.49, src=MOB, ss=12.6, sp=0.8, z=(1.08, 1.18), c=(.45, .42, .45, .42), g=dict(exp=-0.15), tr='cut',
      v=dict(mode='full', c=(.45, .45, .45, .45))),
 dict(t=18.59, src=MK+'47830.mp4', ss=1.0, sp=0.7, z=(1.04, 1.12), c=(.55, .5, .5, .5), g=dict(exp=-0.1), tr='cut',
      v=dict(mode='win', c=(.6, .5, .55, .5))),
 dict(t=19.68, src=MK+'47588.mp4', ss=3.2, sp=0.7, z=(1.1, 1.18), c=(.45, .55, .5, .55), g=dict(exp=-0.1), tr='cut',
      v=dict(mode='win', c=(.4, .55, .45, .55))),
 dict(t=20.77, src=MK+'47830.mp4', ss=4.6, sp=0.5, z=(1.12, 1.22), c=(.45, .5, .5, .5), g=dict(exp=-0.15), tr='cut',
      v=dict(mode='win', c=(.45, .5, .5, .5))),
 dict(t=22.95, src=MK+'63.mp4', ss=6.5, sp=0.5, z=(1.08, 1.16), c=(.5, .5, .5, .5), g=dict(exp=-0.2), tr='cut', fadeout=0.6,
      v=dict(mode='win', c=(.5, .5, .5, .5))),
 # ---- ACT 4: THE PROOF (claims from takaifilms.jp)
 dict(t=24.00, src=MK+'74.mp4', ss=2.0, sp=0.6, z=(1.04, 1.12), c=(.45, .55, .5, .55), g=dict(exp=0.05), tr='flash',
      v=dict(mode='win', c=(.35, .55, .4, .55))),
 dict(t=25.54, src=WEB+'takai-protected-vehicle.webp', z=(1.06, 1.18), c=(.5, .66, .5, .64), g=dict(exp=-0.1), tr='whip',
      v=dict(mode='full', c=(.5, .6, .5, .6), z=(1.0, 1.08))),
 dict(t=27.99, src=MOB, ss=6.36, sp=0.5, z=(1.0, 1.08), c=(.5, .42, .5, .42), g=dict(exp=-0.3), tr='cut',
      v=dict(mode='full', c=(.5, .5, .5, .5))),
 dict(t=29.49, src=MOB, ss=7.20, sp=0.9, z=(1.0, 1.06), c=(.5, .38, .5, .4), g=dict(exp=-0.1), tr='cut',
      v=dict(mode='full', c=(.5, .5, .5, .5))),
 dict(t=30.18, src=WEB+'hero-car-3.webp', z=(1.04, 1.14), c=(.45, .55, .5, .55), g=dict(), tr='flash',
      v=dict(mode='full', c=(.45, .55, .45, .55))),
 dict(t=31.67, src=WEB+'takai-installation.webp', z=(1.0, 1.1), c=(.5, .58, .5, .62), g=dict(exp=-0.1), tr='whip',
      v=dict(mode='full', c=(.5, .5, .5, .55), z=(1.0, 1.08))),
 dict(t=33.18, src=MK+'4447.mp4', ss=6.0, sp=1.0, z=(1.0, 1.06), c=(.5, .5, .5, .5), g=dict(sat=0.75, exp=-0.15), tr='cut',
      v=dict(mode='full', c=(.48, .5, .5, .5))),
 dict(t=34.00, src=PX+'px181114.mp4', ss=1.0, sp=0.8, z=(1.0, 1.08), c=(.5, .5, .5, .5), g=dict(exp=-0.1), tr='cut',
      v=dict(mode='full', c=(.5, .5, .55, .5))),
 dict(t=36.17, src=MK+'4231.mp4', ss=6.0, sp=0.8, z=(1.04, 1.1), c=(.5, .45, .5, .45), g=dict(exp=-0.1), tr='cut',
      v=dict(mode='win', c=(.5, .45, .5, .45))),
 dict(t=37.82, src=WEB+'kv03_pc.webp', z=(1.16, 1.04), c=(.45, .35, .45, .4), g=dict(exp=-0.15), tr='cut',
      v=dict(mode='full', c=(.3, .4, .3, .45))),
 # ---- ACT 5: THE SPIRIT -> finale
 dict(t=39.59, src=MK+'20061.mp4', ss=0.5, sp=0.8, z=(1.0, 1.06), c=(.5, .5, .5, .5), g=dict(exp=0.1), tr='flash',
      v=dict(mode='win', c=(.42, .5, .42, .5))),
 dict(t=41.35, src=PX+'px110931.mp4', ss=0.5, sp=0.8, z=(1.0, 1.08), c=(.42, .5, .42, .5), g=dict(exp=0.05), tr='cut',
      v=dict(mode='full', c=(.4, .5, .44, .5))),
 dict(t=43.54, finale=True, tr='dissolve'),
]
END = 59.6          # music tail ends 58.64; hold on the end card, then black

# Supers. style: title (JP + EN), word (kinetic), claim (JP big / rule / EN), brand
SUPERS = [
 dict(t0=0.45, t1=2.10, style='title', jp='道は、容赦しない。', en='THE ROAD SHOWS NO MERCY.'),
 dict(t0=3.34, t1=4.36, style='word', jp='飛び石', en='STONE CHIPS'),
 dict(t0=5.52, t1=6.55, style='word', jp='雨', en='RAIN'),
 dict(t0=7.70, t1=8.73, style='word', jp='時間', en='TIME'),
 dict(t0=10.50, t1=12.00, style='title', jp='日本の匠', en='JAPANESE CRAFTSMANSHIP'),
 dict(t0=15.36, t1=16.38, style='word', jp='日本製', en='MADE IN JAPAN'),
 dict(t0=16.55, t1=20.70, style='claim', jp='見えない鎧', en='PAINT PROTECTION FILM'),
 dict(t0=24.30, t1=27.90, style='claim', jp='自己修復', en='SELF-HEALING TECHNOLOGY'),
 dict(t0=30.30, t1=33.10, style='claim', jp='5年〜生涯保証', en='5-YEAR TO LIFETIME WARRANTY'),
 dict(t0=34.20, t1=37.75, style='claim', jp='認定施工ネットワーク', en='CERTIFIED INSTALLER NETWORK'),
# dict(t0=39.90, t1=43.45, style='title', jp='和の心、世界を守る。', en='THE SPIRIT OF JAPAN, PROTECTING THE WORLD.'),
]
