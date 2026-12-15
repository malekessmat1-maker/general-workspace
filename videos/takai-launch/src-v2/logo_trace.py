"""Trace the official TAKAI logo PNG (takaifilms.jp) into polygons for Blender.
Splits the gold part of the T from the white parts.  python3 logo_trace.py LOGO.png OUT.json"""
import sys, json
import cv2
import numpy as np

src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
UP = 4
im = cv2.resize(im, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
a = im[:, :, 3].astype(np.float32) / 255
bgr = im[:, :, :3].astype(np.float32)
hsv = cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2HSV)
sat = hsv[:, :, 1].astype(np.float32) / 255
solid = a > 0.5
gold = solid & (sat > 0.18)
gold = cv2.morphologyEx(gold.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)
white = solid & ~gold
H, W = a.shape
res = {'w': W, 'h': H, 'groups': {}}
for name, m in (('gold', gold), ('white', white)):
    m8 = (m * 255).astype(np.uint8)
    m8 = cv2.GaussianBlur(m8, (5, 5), 0)
    _, m8 = cv2.threshold(m8, 127, 255, cv2.THRESH_BINARY)
    cnts, hier = cv2.findContours(m8, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    polys = []
    for c in cnts:
        if cv2.contourArea(c) < 60:
            continue
        ap = cv2.approxPolyDP(c, 1.2, True)[:, 0, :]
        polys.append([[float(x), float(y)] for x, y in ap])
    res['groups'][name] = polys
    print(name, len(polys))
json.dump(res, open(out, 'w'))
