"""CG hero (b): self-healing. Macro of a black film surface covered in wash swirls
and scratches; a softbox drifts over it, then a warm heat front passes and the
scratches melt closed.

blender -b -P cg_heal.py -- OUTDIR [frames spp pct]
"""
import bpy, bmesh, math, random, sys, os
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from cg_common import reset, N, area_light, camera, key_value, set_interp

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/heal'
TEST = len(argv) > 1
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(3)

# ---------------- scratch height map (procedural) ----------------
S = 3072
H = np.zeros((S, S), np.float32)
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)


def stroke(pts, width, depth):
    # the map tiles on the plane, so every stroke is drawn toroidally (no seams)
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            _stroke([(x + ox, y + oy) for x, y in pts], width, depth)


def _stroke(pts, width, depth):
    global H
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        minx, maxx = int(max(0, min(x0, x1) - 8)), int(min(S, max(x0, x1) + 8))
        miny, maxy = int(max(0, min(y0, y1) - 8)), int(min(S, max(y0, y1) + 8))
        if maxx <= minx or maxy <= miny:
            continue
        X = xx[miny:maxy, minx:maxx]; Y = yy[miny:maxy, minx:maxx]
        dx, dy = x1 - x0, y1 - y0
        L2 = dx * dx + dy * dy + 1e-6
        t = np.clip(((X - x0) * dx + (Y - y0) * dy) / L2, 0, 1)
        d = np.hypot(X - (x0 + t * dx), Y - (y0 + t * dy))
        prof = depth * np.exp(-(d / width) ** 2)
        H[miny:maxy, minx:maxx] = np.maximum(H[miny:maxy, minx:maxx], prof)


# long key-scratch / wash-mark strokes
for k in range(60):
    x, y = rng.uniform(0, S), rng.uniform(0, S)
    ang = rng.uniform(-0.6, 0.6) + (math.pi / 2 if k % 3 == 0 else 0)
    L = rng.uniform(400, 2200)
    curv = rng.uniform(-0.0012, 0.0012)
    n = 40
    pts = []
    for i in range(n + 1):
        s = L * i / n
        a = ang + curv * s
        pts.append((x + s * math.cos(a), y + s * math.sin(a)))
        x, y = pts[-1][0] - s * math.cos(a) + (L / n) * math.cos(a), pts[-1][1] - s * math.sin(a) + (L / n) * math.sin(a)
    # rebuild cleanly
    x, y = pts[0]
    pts2 = [(x, y)]
    a = ang
    for i in range(n):
        a += curv * L / n
        x += (L / n) * math.cos(a); y += (L / n) * math.sin(a)
        pts2.append((x, y))
    stroke(pts2, rng.uniform(0.9, 2.0), rng.uniform(0.5, 1.0))
# circular swirl marks (buffer holograms)
for k in range(70):
    cx, cy = rng.uniform(0, S), rng.uniform(0, S)
    r = rng.uniform(250, 1100)
    a0 = rng.uniform(0, 2 * math.pi)
    span = rng.uniform(0.3, 1.0)
    pts = [(cx + r * math.cos(a0 + span * i / 30), cy + r * math.sin(a0 + span * i / 30)) for i in range(31)]
    stroke(pts, rng.uniform(0.7, 1.3), rng.uniform(0.3, 0.7))
H = np.clip(H, 0, 1)
sc = reset()
SP = os.path.join(OUT, 'scratch16.png')
import struct, zlib
def save_png16(path, arr):
    h, w = arr.shape
    raw = b''.join(b'\x00' + (arr[i] * 65535).astype('>u2').tobytes() for i in range(h))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 16, 0, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))
save_png16(SP, H)
print('scratch coverage', float((H > 0.1).mean()))
img = bpy.data.images.load(SP)
img.colorspace_settings.name = 'Non-Color'

# ---------------- scene ----------------
sc.frame_start, sc.frame_end = 1, 135
bpy.ops.mesh.primitive_plane_add(size=2.4, location=(0, 0, 0))
plane = bpy.context.active_object
bpy.ops.object.shade_smooth()

mat = bpy.data.materials.new('Film')
g = N(mat)
tc = g.n('ShaderNodeTexCoord')
geo = g.n('ShaderNodeNewGeometry')
tex = g.n('ShaderNodeTexImage', _interpolation='Cubic')
tex.image = img
mp = g.n('ShaderNodeMapping')
mp.inputs['Scale'].default_value = (1 / 0.22, 1 / 0.22, 1)
g.link(geo.outputs['Position'], mp.inputs['Vector'])
g.link(mp.outputs[0], tex.inputs['Vector'])
sep = g.n('ShaderNodeSeparateXYZ'); g.link(geo.outputs['Position'], sep.inputs[0])
front = g.n('ShaderNodeValue'); front.label = 'front'
# heal = smoothstep over (front - x): 0 ahead of the front, 1 behind it
dx = g.math('SUBTRACT', front, sep.outputs[0])
hl = g.math('DIVIDE', dx, 0.018)
heal = g.math('MINIMUM', g.math('MAXIMUM', hl, 0.0), 1.0)
keep = g.math('SUBTRACT', 1.0, heal)
keep = g.math('MULTIPLY', keep, keep)
scr = g.math('MULTIPLY', tex.outputs['Color'], keep)
# heat band at the front: warm glow carried by the scratches as they close
bd = g.math('DIVIDE', g.math('SUBTRACT', dx, 0.004), 0.009)
bd2 = g.math('MULTIPLY', g.math('MULTIPLY', bd, bd), -1.0)
band = g.math('EXPONENT', bd2)
glow = g.math('MULTIPLY', band, g.math('ADD', g.math('MULTIPLY', tex.outputs['Color'], 3.0), 0.06))
glow = g.math('MULTIPLY', glow, float(os.environ.get('GLOW', 2.5)))
bump = g.n('ShaderNodeBump', Strength=1.0, Distance=0.00035, _invert=True)
g.link(scr.outputs[0], bump.inputs['Height'])
rough = g.math('ADD', g.math('MULTIPLY', scr, 0.5), 0.18)
basec = g.n('ShaderNodeMix', _data_type='RGBA')
basec.inputs['A'].default_value = (0.004, 0.0045, 0.006, 1)
basec.inputs['B'].default_value = (0.09, 0.09, 0.095, 1)
g.link(scr.outputs[0], basec.inputs['Factor'])
bsdf = g.n('ShaderNodeBsdfPrincipled')
g.link(basec.outputs['Result'], bsdf.inputs['Base Color'])
g.link(rough.outputs[0], bsdf.inputs['Roughness'])
bsdf.inputs['Specular IOR Level'].default_value = 0.2
bsdf.inputs['Coat Weight'].default_value = 1.0
bsdf.inputs['Coat Roughness'].default_value = 0.008
g.link(bump.outputs[0], bsdf.inputs['Coat Normal'])
g.link(bump.outputs[0], bsdf.inputs['Normal'])
bsdf.inputs['Emission Color'].default_value = (1.0, 0.38, 0.06, 1)
g.link(glow.outputs[0], bsdf.inputs['Emission Strength'])
out = g.n('ShaderNodeOutputMaterial')
g.link(bsdf.outputs[0], out.inputs[0])
plane.data.materials.append(mat)
key_value(front, [(1, -0.14), (40, -0.14), (116, 0.13), (135, 0.20)])

# moving softbox: its reflection drifts across the surface and reveals the damage
soft = area_light('Softbox', (-0.35, 0.62, 0.36), (0, 0.05, 0), 0.30, 0.10, float(os.environ.get('SOFT', 4)), (0.92, 0.95, 1.0))
for f, x in ((1, -0.30), (135, 0.22)):
    soft.location.x = x
    soft.keyframe_insert('location', frame=f)
set_interp(soft, 'LINEAR')
strip = area_light('Strip', (0.0, 0.9, 0.16), (0, 0, 0), 2.0, 0.015, float(os.environ.get('STRIP', 3)), (0.7, 0.8, 1.0))
# warm heat light travelling with the front
heat = area_light('Heat', (-0.40, 0.10, 0.08), (0, 0, 0), 0.015, 0.4, 0.0, (1.0, 0.45, 0.12))
for f, x, e in ((1, -0.16, 0), (40, -0.14, 0), (48, -0.115, 2.5), (110, 0.11, 2.5), (125, 0.17, 0)):
    heat.location.x = x
    heat.data.energy = e
    heat.keyframe_insert('location', frame=f)
    heat.data.keyframe_insert('energy', frame=f)

cam = camera((0.0, -0.16, 0.13), (0.0, 0.03, 0.0), lens=70, fstop=float(os.environ.get('FSTOP', 16)), focus=(0, 0.03, 0))
c0, c1 = Vector((-0.02, -0.16, 0.13)), Vector((0.015, -0.14, 0.115))
for f in (1, 135):
    cam.location = c0.lerp(c1, (f - 1) / 134)
    cam.keyframe_insert('location', frame=f)
set_interp(cam, 'LINEAR')
fe = bpy.data.objects.new('Focus', None); sc.collection.objects.link(fe)
fe.location = (0, 0.03, 0)
cam.data.dof.focus_object = fe

sc.render.filepath = os.path.join(OUT, 'f_')
if TEST:
    sc.cycles.samples = int(argv[2]) if len(argv) > 2 else 16
    sc.render.resolution_percentage = int(argv[3]) if len(argv) > 3 else 25
    for fr in [int(x) for x in argv[1].split(',')]:
        sc.frame_set(fr)
        sc.render.filepath = os.path.join(OUT, 'test_%03d.png' % fr)
        bpy.ops.render.render(write_still=True)
else:
    sc.cycles.samples = int(os.environ.get('SPP', 16))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'heal.blend'))
    sc.render.resolution_percentage = int(os.environ.get('PCT', 100))
    sc.frame_step = int(os.environ.get('STEP', 1))
    if os.environ.get('TMAP'):   # native slow motion: remap time so no frames are blended later
        sc.render.frame_map_old, sc.render.frame_map_new = 100, int(os.environ['TMAP'])
    sc.frame_start, sc.frame_end = int(os.environ.get('F0', sc.frame_start)), int(os.environ.get('F1', sc.frame_end))
    bpy.ops.render.render(animation=True)
