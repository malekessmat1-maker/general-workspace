#!/usr/bin/env python3
"""v7: build a pool of CLEAN reference shots (client-supplied refs; private reference film only).
For each reference video, slide a window (len WIN s, hop 0.5 s, 8 fps samples) and reject windows that contain a scene cut.
In each window, every burned-in caption box (text-row detector, padded) + the four corner watermark zones are forbidden;
the largest 16:9 crop that avoids all of them (>= 42 % of the frame width) is kept. Output src/v7/ref_pool.json."""
import cv2, numpy as np, json, glob, os, sys
U = "/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef/"
VIDS = ["06295258", "11d9e9f2", "718661e4", "de504f11", "8bb685be"]
WIN = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
def text_boxes(fr):
    h, w = fr.shape[:2]; g = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY); boxes = []
    k = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
    for th in (cv2.morphologyEx(g, cv2.MORPH_TOPHAT, k), cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, k)):
        m = (th > 60).astype(np.uint8)
        n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
        comps = [(st[i, 1] + st[i, 3], st[i, 3], st[i, 0], st[i, 1], st[i, 2]) for i in range(1, n) if 5 <= st[i, 3] <= 140 and 2 <= st[i, 2] <= 220 and st[i, 4] >= 10]
        used = set()
        for i, c in enumerate(comps):
            row = [d for d in comps if abs(d[0] - c[0]) <= 5 and 0.45 < d[1] / c[1] < 2.2]
            if len(row) >= 2:
                xs = [d[2] for d in row] + [d[2] + d[4] for d in row]; ys = [d[3] for d in row]
                if max(xs) - min(xs) < w * 0.75: boxes.append((min(xs) - 14, min(ys) - 12, max(xs) + 14, c[0] + 12))
    return boxes
def corners(w, h): return [(0, 0, 0.24 * w, 0.11 * h), (0.78 * w, 0.78 * h, w, h), (0, 0.9 * h, 0.2 * w, h)]   # TikTok handle (top-left), logo+handle (bottom-right), 'AI generated' tag (bottom-left)
def best_crop(w, h, forb, gmap, aspect=16 / 9, minfrac=0.39):
    # largest clean crop of the given aspect; among same-size candidates pick the one with the most picture detail (gradient energy)
    for frac in np.arange(1.0, minfrac, -0.03):
        ch = h * frac if aspect < 1 else min(h, w * frac / aspect); cw = ch * aspect
        if cw > w: continue
        best = None
        for y in np.linspace(0, h - ch, 9):
            for x in np.linspace(0, w - cw, 13):
                if all(x >= b[2] or x + cw <= b[0] or y >= b[3] or y + ch <= b[1] for b in forb):
                    e = float(gmap[int(y):int(y + ch), int(x):int(x + cw)].mean())
                    if best is None or e > best[0]: best = (e, [int(x), int(y), int(cw), int(ch)])
        if best: return best[1], best[0]
    return None, 0
pool = []
for v in VIDS:
    f = glob.glob(U + v + "-*")[0]; cap = cv2.VideoCapture(f); fps = cap.get(cv2.CAP_PROP_FPS); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = n / fps; frames = []; i = 0; step = fps / 8
    nxt = 0.0
    while True:
        ok, fr = cap.read()
        if not ok: break
        if i >= nxt: frames.append((i / fps, fr)); nxt += step
        i += 1
    h, w = frames[0][1].shape[:2]
    info = []
    prev = None
    for t, fr in frames:
        small = cv2.resize(cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY), (64, 36)).astype(np.float32)
        cut = prev is not None and float(np.mean(np.abs(small - prev))) > 28
        prev = small; info.append((t, cut, text_boxes(fr), fr))
    t = 0.0; last_end = -1
    while t + WIN < dur - 4.0:      # skip their end cards (last 4 s)
        sel = [x for x in info if t <= x[0] < t + WIN]
        if len(sel) >= 4 and not any(x[1] for x in sel[1:]) and t >= last_end:
            forb = corners(w, h) + [b for x in sel for b in x[2]]
            mid = sel[len(sel) // 2][3]
            gmap = cv2.blur(np.abs(cv2.Laplacian(cv2.cvtColor(mid, cv2.COLOR_BGR2GRAY), cv2.CV_32F)), (9, 9))
            cr, e = best_crop(w, h, forb, gmap); pr, pe = best_crop(w, h, forb, gmap, 3 / 4, 0.55)
            if cr or pr:
                pool.append(dict(vid=v, file=os.path.basename(f), t0=round(t, 2), dur=WIN, crop=cr, frac=round(cr[2] / w, 2) if cr else 0, detail=round(e, 1),
                                 pcrop=pr, pdetail=round(pe, 1), W=w, H=h)); last_end = t + WIN
        t += 0.25
    print(v, w, h, "windows kept:", sum(1 for p in pool if p["vid"] == v), file=sys.stderr)
json.dump(pool, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.environ.get("POOL_OUT", "ref_pool.json")), "w"), indent=0)
print("pool", len(pool), "| portrait crops:", sum(1 for p in pool if p["pcrop"]))
