#!/usr/bin/env python3
"""v7: find caption-free windows in the 5 client reference videos (their burned-in caption words must never appear).
Heuristic text detector per frame (6 fps) over the caption zone (x 6-94 %, y 22-82 %): white/black top-hat -> letter-sized
components -> >=3 components on one baseline = caption. Writes src/v7/ref_clean.json: [{vid, t0, t1}] runs >= 0.5 s.
Conservative by design; every lifted shot is also checked by eye on a contact sheet (production/contact-sheets/v7-refs/)."""
import cv2, numpy as np, json, glob, os, sys
U = "/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef/"
VIDS = ["06295258", "11d9e9f2", "718661e4", "de504f11", "8bb685be"]
def has_text(fr):
    h, w = fr.shape[:2]; g = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY)
    z = g[int(h * 0.22):int(h * 0.82), int(w * 0.06):int(w * 0.94)]
    k = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
    for th in (cv2.morphologyEx(z, cv2.MORPH_TOPHAT, k), cv2.morphologyEx(z, cv2.MORPH_BLACKHAT, k)):
        m = (th > 70).astype(np.uint8)
        n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
        comps = [(st[i, 1] + st[i, 3], st[i, 3], st[i, 0]) for i in range(1, n) if 6 <= st[i, 3] <= 60 and 2 <= st[i, 2] <= 80 and st[i, 4] >= 12]
        comps.sort()
        for i in range(len(comps)):   # same baseline (bottom y within 4 px), similar height
            row = [c for c in comps if abs(c[0] - comps[i][0]) <= 4 and 0.5 < c[1] / comps[i][1] < 2.0]
            if len(row) >= 3:
                xs = sorted(c[2] for c in row)
                if xs[-1] - xs[0] < w * 0.6: return True
    return False
out = []
for v in VIDS:
    f = glob.glob(U + v + "-*")[0]; cap = cv2.VideoCapture(f); fps = cap.get(cv2.CAP_PROP_FPS); step = max(1, round(fps / 6))
    i = 0; flags = []
    while True:
        ok, fr = cap.read()
        if not ok: break
        if i % step == 0: flags.append((i / fps, has_text(fr)))
        i += 1
    run = None
    for t, txt in flags + [(flags[-1][0] + 1, True)]:
        if not txt and run is None: run = t
        if txt and run is not None:
            if t - run >= 0.5: out.append(dict(vid=v, t0=round(run, 2), t1=round(t - 1 / 6, 2)))
            run = None
    print(v, "frames", len(flags), "text", sum(x for _, x in flags), "clean runs", sum(1 for o in out if o["vid"] == v), file=sys.stderr)
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ref_clean.json"), "w"), indent=0)
