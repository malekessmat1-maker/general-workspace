#!/usr/bin/env python3
"""v5: Geist (SIL OFL, self-hosted on power-studio.vercel.app) -> glyph outlines JSON for real 3D extruded type in Three.js
(core ShapePath + ExtrudeGeometry; no FontLoader addon needed). Instances the variable font at wght=800, removes overlaps, writes quadratic outlines.
  python3 src/utilities/font_glyphs_v5.py -> assets/fonts3d/geist-800.json"""
import json, os, sys
sys.path.insert(0, "/dev/shm/pylib")   # skia-pathops (overlap removal), installed on tmpfs
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import RecordingPen
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
f = TTFont(f"{R}/assets/typography/GeistSans.woff2"); f = instantiateVariableFont(f, {"wght": 800})
from fontTools.ttLib.removeOverlaps import removeOverlaps
removeOverlaps(f)   # variable fonts keep overlapping contours (H = 2 stems + a bar); earcut needs clean, non-overlapping outlines
gs = f.getGlyphSet(); cmap = f.getBestCmap(); hmtx = f["hmtx"]
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.?!,%'’-·: "
out = {"unitsPerEm": f["head"].unitsPerEm, "ascender": f["hhea"].ascent, "glyphs": {}}
for ch in CHARS:
    g = cmap.get(ord(ch))
    if not g: continue
    pen = RecordingPen(); gs[g].draw(pen); cmds = []
    for op, pts in pen.value:
        if op == "moveTo": cmds.append(["M", *pts[0]])
        elif op == "lineTo": cmds.append(["L", *pts[0]])
        elif op == "qCurveTo":   # may contain several implied on-curve points
            ps = list(pts)
            if ps[-1] is None: ps = ps[:-1]
            for i in range(len(ps) - 1):
                c = ps[i]; e = ps[i + 1] if i == len(ps) - 2 else ((ps[i][0] + ps[i + 1][0]) / 2, (ps[i][1] + ps[i + 1][1]) / 2)
                cmds.append(["Q", c[0], c[1], e[0], e[1]])
        elif op == "curveTo": cmds.append(["C", *pts[0], *pts[1], *pts[2]])
        elif op in ("closePath", "endPath"): cmds.append(["Z"])
    out["glyphs"][ch] = {"adv": hmtx[g][0], "cmds": cmds}
json.dump(out, open(f"{R}/assets/fonts3d/geist-800.json", "w"), separators=(",", ":"))
print("glyphs", len(out["glyphs"]), os.path.getsize(f"{R}/assets/fonts3d/geist-800.json"))
