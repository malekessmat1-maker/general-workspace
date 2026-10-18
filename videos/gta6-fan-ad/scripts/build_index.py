# Generates index.html from the shot table (one source of truth for cut times = STORYBOARD.md grid).
# 160 BPM, beat = 0.375 s = 9 frames @ 24 fps. Whip pans overlap the two shots by W seconds either side of the cut.
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = 1 / 24
W = 0.0834   # whip half-width (2 frames)

# (name, start, end) on the timeline; footage files carry a 0.30 s tail handle
SHOTS = [
  ("s01-sunset", 0.000, 1.500), ("s02-fronds", 1.500, 2.250), ("s03-palm", 2.250, 3.000),
  ("s04-hotel", 3.000, 3.750), ("s05-headlamp", 3.750, 4.500), ("s06-vacancy", 4.500, 5.250), ("s07-club", 5.250, 6.000),
  ("s08-trails", 6.000, 6.375), ("s09-needle", 6.375, 6.750), ("s10-bokeh", 6.750, 7.125), ("s11-boat", 7.125, 7.500),
  ("s12-cash", 7.500, 7.875), ("s13-sidecar", 7.875, 8.250), ("s14-pov", 8.250, 8.625), ("s15-tunnel", 8.625, 9.000),
  ("c01-heli", 9.000, 9.375),
]
# eighth-note chaos cuts: 4/5 frames alternating from 9.375 to 11.25
chaos = ["c02-rain", "c03-window", "c04-drive", "c05-city", "c06-burn", "c07-bridge", "c08-round", "c09-lips", "c10-needle", "c11-flare"]
fr = 225
for i, n in enumerate(chaos):
    d = 5 if i % 2 == 0 else 4
    SHOTS.append((n, fr / 24, (fr + d) / 24)); fr += d
assert fr == 270
SHOTS.append(("c12-slam", 11.25, 11.625))
WHIPS = {6.375: -1, 7.125: 1, 7.875: -1, 8.625: 1}   # cut time -> direction (-1 = travel left)

vids = []
for k, (n, a, b) in enumerate(SHOTS):
    a2 = a - W if a in WHIPS else a
    b2 = b + W if b in WHIPS else b
    vids.append(f'        <div class="shot" id="w-{n}" data-layout-allow-overflow><video id="v-{n}" class="clip" src="assets/footage/{n}.mp4" muted playsinline '
                f'data-start="{a2:.4f}" data-duration="{b2 - a2:.4f}" data-media-start="0" data-track-index="{k % 2}"></video></div>')
VIDEOS = "\n".join(vids)
whip_js = ",".join(f"[{t},{d},'w-{[s for s in SHOTS if abs(s[2]-t)<1e-6][0][0]}','w-{[s for s in SHOTS if abs(s[1]-t)<1e-6][0][0]}']" for t, d in WHIPS.items())
cuts_js = ",".join(f"{s[1]:.4f}" for s in SHOTS)

STAR = "M50 4 L61.8 37.6 L97.6 38.2 L69.1 59.9 L79.4 94.1 L50 73.8 L20.6 94.1 L30.9 59.9 L2.4 38.2 L38.2 37.6 Z"
def star(i):
    return (f'<div class="star" id="star{i}"><svg viewBox="0 0 100 100" class="st-off"><path d="{STAR}"/></svg>'
            f'<svg viewBox="0 0 100 100" class="st-on"><path d="{STAR}"/></svg>'
            f'<svg viewBox="0 0 100 100" class="st-r"><path d="{STAR}"/></svg><svg viewBox="0 0 100 100" class="st-c"><path d="{STAR}"/></svg>'
            f'<i class="ring" data-layout-allow-overflow></i></div>')
STARS = "".join(star(i) for i in range(1, 6))
TSTARS = "".join(f'<svg viewBox="0 0 100 100" class="tstar" id="ts{i}"><path d="{STAR}"/></svg>' for i in range(1, 6))

html = open(os.path.join(ROOT, "scripts/index.template.html")).read()
html = html.replace("{{VIDEOS}}", VIDEOS).replace("{{WHIPS}}", whip_js).replace("{{CUTS}}", cuts_js)
html = html.replace("{{STARS}}", STARS).replace("{{TSTARS}}", TSTARS)
open(os.path.join(ROOT, "index.html"), "w").write(html)
t = open(os.path.join(ROOT, "scripts/title-card.template.html")).read().replace("{{TSTARS}}", TSTARS)
os.makedirs(os.path.join(ROOT, "compositions"), exist_ok=True)
open(os.path.join(ROOT, "compositions/title-card.html"), "w").write(t)
print("index.html + compositions/title-card.html written:", len(SHOTS), "shots")
