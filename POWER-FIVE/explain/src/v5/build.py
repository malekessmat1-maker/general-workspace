"""POWER-EXPLAIN v5 "THE P": builds the whole Blender world from scratch, headless:
    blender -b --factory-startup -P build.py -- [--engine CYCLES|EEVEE] [--res 1920x1080] [--spp 16]
-> /dev/shm/five-explain5/scene.blend (regenerated, never committed).
One monumental glossy red POWER P-mark (the official even-odd path, red lacquer faces, brushed-metal bevels, polished white dot), a wet black floor,
a Poly Haven HDRI for reflections only (camera sees black), hard key + rim lights, cheap haze cards instead of volumetrics.
Every voice line (production/v3_words.json) is a camera move or a physical event; set pieces are shown only during their shot.
Rigid-body sims (IMPOSSIBLE letters, the DIE shatter) run in a throw-away scene and are baked to keyframes, so any frame renders deterministically."""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector, Matrix, Quaternion, Euler
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d):
    return argv[argv.index(k) + 1] if k in argv else d
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(HERE))
A = R + '/assets/v5/'; SHM = '/dev/shm/five-explain5/'; CL = SHM + 'clips/'; TX = SHM + 'tex/'
W = json.load(open(R + '/production/v3_words.json')); ws = lambda i: W[i]['s']
FPS = 30; NF = 1296; fr = lambda t: int(round(t * FPS))
random.seed(5)
# ------------------------------------------------------------------ scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.frame_start = 0; S.frame_end = NF - 1; S.render.fps = FPS
COL = S.collection
def link(ob):
    COL.objects.link(ob); return ob
def empty(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); e.location = loc; return link(e)
def mesh_obj(name, verts, faces, uvs=None, mats=()):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if uvs is not None:
        uvl = me.uv_layers.new(); k = 0
        for p in me.polygons:
            for li in p.loop_indices: uvl.data[li].uv = uvs[k]; k += 1
    for m in mats: me.materials.append(m)
    return link(bpy.data.objects.new(name, me))
def quad(name, w, h, mat, u0=0, u1=1, v0=0, v1=1):
    """a w x h plane standing up, facing -Y, centred on its origin, UV (u0..u1, v0..v1)"""
    v = [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)]
    return mesh_obj(name, v, [(0, 1, 2, 3)], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], [mat])
def box(name, sx, sy, sz, mat, loc=(0, 0, 0)):
    x, y, z = sx / 2, sy / 2, sz / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)]
    o = mesh_obj(name, v, f, None, [mat]); o.location = loc; return o
def smooth(ob, ang=0.6):
    for p in ob.data.polygons: p.use_smooth = True
    try:
        ob.data.set_sharp_from_angle(angle=ang)
    except Exception: pass
# ------------------------------------------------------------------ keyframe helpers
def key(owner, path, f, val, idx=-1):
    a = owner
    setattr(a, path, val) if idx < 0 else getattr(a, path).__setitem__(idx, val)
    owner.keyframe_insert(path, frame=f, index=idx)
def finish_interp(owner, kind='LINEAR'):
    ad = owner.animation_data if hasattr(owner, 'animation_data') else None
    if ad and ad.action:
        for fc in ad.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = kind
def visible(ob, ranges):
    """hide_render/hide_viewport keyed CONSTANT: visible only inside [f0, f1) of each range"""
    ob.hide_render = True; ob.keyframe_insert('hide_render', frame=-5)
    for f0, f1 in ranges:
        ob.hide_render = False; ob.keyframe_insert('hide_render', frame=f0)
        ob.hide_render = True; ob.keyframe_insert('hide_render', frame=f1)
    for fc in ob.animation_data.action.fcurves:
        if fc.data_path == 'hide_render':
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'
def ease(x):  # smoothstep
    x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def eout(x, p=3):
    x = min(1, max(0, x)); return 1 - (1 - x) ** p
def ein(x, p=3):
    x = min(1, max(0, x)); return x ** p
def lerp(a, b, x): return a + (b - a) * x
def vlerp(a, b, x): return Vector(a).lerp(Vector(b), x)
def anim(ob, f0, f1, fn, pad=2):
    """key ob's location/rotation/scale every frame from fn(f) -> dict(loc=, rot=(euler), scale=)"""
    for f in range(f0 - pad, f1 + pad):
        d = fn(f)
        if 'loc' in d: ob.location = d['loc']; ob.keyframe_insert('location', frame=f)
        if 'rot' in d: ob.rotation_euler = d['rot']; ob.keyframe_insert('rotation_euler', frame=f)
        if 'scale' in d: ob.scale = d['scale'] if hasattr(d['scale'], '__len__') else (d['scale'],) * 3; ob.keyframe_insert('scale', frame=f)
    finish_interp(ob)
# ------------------------------------------------------------------ materials
def nt(m):
    m.use_nodes = True; return m.node_tree.nodes, m.node_tree.links
def principled(name, base=(0.8, 0.8, 0.8), rough=0.3, metal=0.0, coat=0.0, coat_r=0.03, aniso=0.0, emit=None, es=0.0):
    m = bpy.data.materials.new(name); n, l = nt(m); p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = (*base, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = coat_r; p.inputs['Anisotropic'].default_value = aniso
    if emit: p.inputs['Emission Color'].default_value = (*emit, 1); p.inputs['Emission Strength'].default_value = es
    return m
def img(path, cs='sRGB'):
    i = bpy.data.images.load(path, check_existing=True); i.colorspace_settings.name = cs; return i
def texnode(n, path, cs='sRGB', proj=None):
    t = n.new('ShaderNodeTexImage'); t.image = img(path, cs)
    if proj: t.projection = proj
    return t
def seq_node(n, clip, start, offset=0, cyclic=False, interp='Linear'):
    """an image-sequence texture: POWER's clip <clip> plays from scene frame <start> (skipping <offset> frames)"""
    files = sorted(os.listdir(CL + clip)); t = n.new('ShaderNodeTexImage')
    im = bpy.data.images.load(CL + clip + '/' + files[0], check_existing=True); im.source = 'SEQUENCE'; t.image = im
    u = t.image_user; u.frame_duration = len(files) - offset; u.frame_start = start; u.frame_offset = offset; u.use_auto_refresh = True; u.use_cyclic = cyclic
    t.interpolation = interp; t.extension = 'EXTEND'; return t
def screen_mat(name, clip, start, offset=0, cyclic=False, strength=2.2, rot90=False):
    """a video screen: glossy black glass with POWER's edit as emission (reflections on lacquer and floor come for free)"""
    m = principled(name, (0.0, 0.0, 0.0), 0.12, coat=0.4); n, l = nt(m); p = n['Principled BSDF']
    t = seq_node(n, clip, start, offset, cyclic)
    if rot90:
        uv = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = math.pi / 2; mp.inputs['Location'].default_value[0] = 1
        l.new(uv.outputs['UV'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], t.inputs['Vector'])
    l.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = strength
    return m
def emis(name, col, s, alpha_tex=None):
    m = bpy.data.materials.new(name); n, l = nt(m); n.remove(n['Principled BSDF']); o = n['Material Output']
    e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*col, 1); e.inputs['Strength'].default_value = s
    l.new(e.outputs[0], o.inputs['Surface']); return m
def haze_mat(name, col, s, falloff='layer', noise=0.0):
    """additive glow card (Transparent + Emission), facing-ratio falloff: a cheap stand-in for volumetric haze and beams"""
    m = bpy.data.materials.new(name); n, l = nt(m); n.remove(n['Principled BSDF']); o = n['Material Output']
    tr = n.new('ShaderNodeBsdfTransparent'); e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*col, 1)
    ad = n.new('ShaderNodeAddShader'); lw = n.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.35
    inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; l.new(lw.outputs['Facing'], inv.inputs[1])
    mul = n.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = s; l.new(inv.outputs[0], mul.inputs[0]); S_IN = mul.inputs[1]
    if noise:
        nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = noise; nz.inputs['Detail'].default_value = 3
        m2 = n.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; l.new(mul.outputs[0], m2.inputs[0]); l.new(nz.outputs['Fac'], m2.inputs[1]); mul = m2
    l.new(mul.outputs[0], e.inputs['Strength']); l.new(tr.outputs[0], ad.inputs[0]); l.new(e.outputs[0], ad.inputs[1]); l.new(ad.outputs[0], o.inputs['Surface'])
    m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    return m, S_IN, mul
def camera_only(ob):
    for a in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'): setattr(ob, a, False)
# lacquer: E31737 in linear, a hint of fingerprints in the roughness, clear coat
LAC = principled('red_lacquer', (0.60, 0.006, 0.026), 0.22, coat=1.0, coat_r=0.012)
n, l = nt(LAC); p = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.35, 0.35, 0.35)
l.new(tc.outputs['Object'], mp.inputs['Vector']); fp = texnode(n, A + 'tex/Fingerprints002/Fingerprints002_2K-JPG_Roughness.jpg', 'Non-Color', 'BOX'); l.new(mp.outputs['Vector'], fp.inputs['Vector'])
mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 0.16; mr.inputs['To Max'].default_value = 0.30; l.new(fp.outputs['Color'], mr.inputs['Value']); l.new(mr.outputs['Result'], p.inputs['Roughness'])
METAL = principled('brushed_metal', (0.9, 0.9, 0.92), 0.28, metal=1.0, aniso=0.75)
n, l = nt(METAL); p = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.6, 0.6, 0.6)
l.new(tc.outputs['Object'], mp.inputs['Vector'])
for f, inp, cs in [('Color', 'Base Color', 'sRGB'), ('Roughness', 'Roughness', 'Non-Color')]:
    t = texnode(n, A + f'tex/Metal009/Metal009_2K-JPG_{f}.jpg', cs, 'BOX'); l.new(mp.outputs['Vector'], t.inputs['Vector']); l.new(t.outputs['Color'], p.inputs[inp])
nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.5; t = texnode(n, A + 'tex/Metal009/Metal009_2K-JPG_NormalGL.jpg', 'Non-Color', 'BOX')
l.new(mp.outputs['Vector'], t.inputs['Vector']); l.new(t.outputs['Color'], nm.inputs['Color']); l.new(nm.outputs['Normal'], p.inputs['Normal'])
DOT = principled('white_dot', (0.92, 0.92, 0.93), 0.04, coat=1.0, coat_r=0.01)
CHROME = principled('chrome', (0.96, 0.96, 0.97), 0.035, metal=1.0)
YEL = principled('yellow_lacquer', (1.0, 0.658, 0.0), 0.12, coat=1.0, coat_r=0.02)
WHITE = principled('white_gloss', (0.86, 0.86, 0.87), 0.16, coat=0.6)
BEZEL = principled('black_glass', (0.012, 0.012, 0.014), 0.07, coat=1.0, coat_r=0.01)
CORE = principled('core', (0.95, 0.85, 0.85), 0.5)
# ------------------------------------------------------------------ world: HDRI for reflections only, camera sees black
Wd = bpy.data.worlds.new('W'); S.world = Wd; n, l = nt(Wd); bg = n['Background']; o = n['World Output']
env = n.new('ShaderNodeTexEnvironment'); env.image = img(A + 'hdri/studio_small_03_2k.hdr', 'Linear Rec.709')
mpw = n.new('ShaderNodeMapping'); tcw = n.new('ShaderNodeTexCoord'); mpw.inputs['Rotation'].default_value[2] = math.radians(200)
l.new(tcw.outputs['Generated'], mpw.inputs['Vector']); l.new(mpw.outputs['Vector'], env.inputs['Vector'])
# darken the lower hemisphere (the HDRI's white studio floor would wash the lacquer)
sep = n.new('ShaderNodeSeparateXYZ'); l.new(tcw.outputs['Generated'], sep.inputs[0]); mrw = n.new('ShaderNodeMapRange'); mrw.inputs['From Min'].default_value = 0.06; mrw.inputs['From Max'].default_value = 0.4   # the horizon band (bright studio walls) would glare on the wet floor
l.new(sep.outputs['Z'], mrw.inputs['Value']); mw = n.new('ShaderNodeMixRGB'); mw.blend_type = 'MULTIPLY'; mw.inputs[0].default_value = 1.0
l.new(env.outputs['Color'], mw.inputs[1]); l.new(mrw.outputs['Result'], mw.inputs[2]); l.new(mw.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.3
lp = n.new('ShaderNodeLightPath'); mix = n.new('ShaderNodeMixShader'); blk = n.new('ShaderNodeBackground'); blk.inputs['Color'].default_value = (0, 0, 0, 1)
l.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); l.new(bg.outputs[0], mix.inputs[1]); l.new(blk.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], o.inputs['Surface'])
WORLD_BG = bg
# ------------------------------------------------------------------ floor: wet black asphalt, mirror puddles, shockwave ripple in the bump
FL = principled('wet_floor', (0.006, 0.006, 0.007), 0.3); FL.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.32; n, l = nt(FL); p = n['Principled BSDF']
tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.22, 0.22, 0.22); l.new(tc.outputs['Object'], mp.inputs['Vector'])
col = texnode(n, A + 'tex/Asphalt025C/Asphalt025C_2K-JPG_Color.jpg'); rgh = texnode(n, A + 'tex/Asphalt025C/Asphalt025C_2K-JPG_Roughness.jpg', 'Non-Color')
nrm = texnode(n, A + 'tex/Asphalt025C/Asphalt025C_2K-JPG_NormalGL.jpg', 'Non-Color')
mp2 = n.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (0.05, 0.05, 0.05); l.new(tc.outputs['Object'], mp2.inputs['Vector'])
pud = texnode(n, A + 'tex/SurfaceImperfections003/SurfaceImperfections003_2K-JPG_Opacity.jpg', 'Non-Color')
for t in (col, rgh, nrm): l.new(mp.outputs['Vector'], t.inputs['Vector'])
l.new(mp2.outputs['Vector'], pud.inputs['Vector'])
dk = n.new('ShaderNodeMixRGB'); dk.blend_type = 'MULTIPLY'; dk.inputs[0].default_value = 1; dk.inputs[2].default_value = (0.035, 0.035, 0.038, 1); l.new(col.outputs['Color'], dk.inputs[1]); l.new(dk.outputs[0], p.inputs['Base Color'])
pm = n.new('ShaderNodeMapRange'); pm.inputs['From Min'].default_value = 0.35; pm.inputs['From Max'].default_value = 0.55; l.new(pud.outputs['Color'], pm.inputs['Value'])   # 1 = puddle
rr = n.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.06; rr.inputs['To Max'].default_value = 0.2; l.new(rgh.outputs['Color'], rr.inputs['Value'])
rmix = n.new('ShaderNodeMix'); rmix.data_type = 'FLOAT'; l.new(pm.outputs['Result'], rmix.inputs['Factor']); l.new(rr.outputs['Result'], rmix.inputs['A']); rmix.inputs['B'].default_value = 0.015
l.new(rmix.outputs['Result'], p.inputs['Roughness'])
nmap = n.new('ShaderNodeNormalMap'); l.new(nrm.outputs['Color'], nmap.inputs['Color'])
ns = n.new('ShaderNodeMath'); ns.operation = 'SUBTRACT'; ns.inputs[0].default_value = 1.0; l.new(pm.outputs['Result'], ns.inputs[1]); ns2 = n.new('ShaderNodeMath'); ns2.operation = 'MULTIPLY'; ns2.inputs[1].default_value = 0.45
l.new(ns.outputs[0], ns2.inputs[0]); l.new(ns2.outputs[0], nmap.inputs['Strength'])
# shockwave: height = A * exp(-((r - v T)/w)^2) * sin(k (r - v T)) ; T = time since the landing (value node keyed)
pos = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'], pos.inputs[0])
xy = n.new('ShaderNodeCombineXYZ'); l.new(pos.outputs['X'], xy.inputs['X']); l.new(pos.outputs['Y'], xy.inputs['Y'])
rl = n.new('ShaderNodeVectorMath'); rl.operation = 'LENGTH'; l.new(xy.outputs[0], rl.inputs[0])
SHOCK = n.new('ShaderNodeValue'); SHOCK.name = 'shockT'; SHOCK.outputs[0].default_value = -1
vt = n.new('ShaderNodeMath'); vt.operation = 'MULTIPLY'; vt.inputs[1].default_value = 16.0; l.new(SHOCK.outputs[0], vt.inputs[0])
d_ = n.new('ShaderNodeMath'); d_.operation = 'SUBTRACT'; l.new(rl.outputs['Value'], d_.inputs[0]); l.new(vt.outputs[0], d_.inputs[1])
g1 = n.new('ShaderNodeMath'); g1.operation = 'DIVIDE'; g1.inputs[1].default_value = 1.6; l.new(d_.outputs[0], g1.inputs[0])
g2 = n.new('ShaderNodeMath'); g2.operation = 'MULTIPLY'; l.new(g1.outputs[0], g2.inputs[0]); l.new(g1.outputs[0], g2.inputs[1])
g3 = n.new('ShaderNodeMath'); g3.operation = 'MULTIPLY'; g3.inputs[1].default_value = -1; l.new(g2.outputs[0], g3.inputs[0])
g4 = n.new('ShaderNodeMath'); g4.operation = 'EXPONENT'; l.new(g3.outputs[0], g4.inputs[0])
s1 = n.new('ShaderNodeMath'); s1.operation = 'MULTIPLY'; s1.inputs[1].default_value = 4.0; l.new(d_.outputs[0], s1.inputs[0])
s2 = n.new('ShaderNodeMath'); s2.operation = 'SINE'; l.new(s1.outputs[0], s2.inputs[0])
h = n.new('ShaderNodeMath'); h.operation = 'MULTIPLY'; l.new(g4.outputs[0], h.inputs[0]); l.new(s2.outputs[0], h.inputs[1])
AMP = n.new('ShaderNodeValue'); AMP.name = 'shockA'; AMP.outputs[0].default_value = 0
h2 = n.new('ShaderNodeMath'); h2.operation = 'MULTIPLY'; l.new(h.outputs[0], h2.inputs[0]); l.new(AMP.outputs[0], h2.inputs[1])
bump = n.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = 1.0; l.new(h2.outputs[0], bump.inputs['Height']); l.new(nmap.outputs['Normal'], bump.inputs['Normal']); l.new(bump.outputs['Normal'], p.inputs['Normal'])
FLOOR = mesh_obj('floor', [(-150, -150, 0), (150, -150, 0), (150, 150, 0), (-150, 150, 0)], [(0, 1, 2, 3)], None, [FL])
# ------------------------------------------------------------------ the P-mark (official path: viewBox 0 0 100 100, even-odd)
SC = 0.06
def arc(cx, cy, r, a0, a1, n=24): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
def rrect(x0, y0, x1, y1, r, n=24):
    return arc(x1 - r, y0 + r, r, -90, 0, n) + arc(x1 - r, y1 - r, r, 0, 90, n) + arc(x0 + r, y1 - r, r, 90, 180, n) + arc(x0 + r, y0 + r, r, 180, 270, n)
def bez(p0, p1, p2, p3, n=16): return [tuple((1 - t) ** 3 * Vector(p0) + 3 * (1 - t) ** 2 * t * Vector(p1) + 3 * (1 - t) * t * t * Vector(p2) + t ** 3 * Vector(p3)) for t in [k / n for k in range(1, n + 1)]]
OUT = rrect(0, 0, 100, 100, 30)        # svg coords (y down)
HOLE = [(34, 22), (30, 80), (40, 80), (47, 60), (58, 60)] + bez((58, 60), (70, 60), (78, 52), (78, 41)) + bez((78, 41), (78, 30), (70, 22), (58, 22))
def curve_solid(name, loops, depth, bevel, res=4, to=lambda x, y: ((x - 50) * SC, (100 - y) * SC)):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = depth; cu.bevel_depth = bevel; cu.bevel_resolution = res
    for lp_ in loops:
        sp = cu.splines.new('POLY'); sp.points.add(len(lp_) - 1)
        for k, (x, y) in enumerate(lp_): X, Y = to(x, y); sp.points[k].co = (X, Y, 0, 1)
        sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(name + '_c', cu)); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)     # stand up, face -Y
    bm.to_mesh(me); bm.free(); return me
mme = curve_solid('Pmark', [OUT, HOLE], 0.5 - 0.07, 0.07, 4)
mme.materials.append(LAC); mme.materials.append(METAL)
for pl in mme.polygons: pl.material_index = 0 if abs(pl.normal.y) > 0.97 else 1
MRIG = empty('mark_rig'); MARK = link(bpy.data.objects.new('Pmark', mme)); MARK.parent = MRIG; smooth(MARK, 0.5)
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=9 * SC, location=((82 - 50) * SC, -0.5 - 0.06, (100 - 82) * SC))
DOTO = bpy.context.active_object; DOTO.name = 'dot'; DOTO.data.materials.append(DOT); smooth(DOTO, 3.2); DOTO.parent = MRIG
for o_ in (DOTO,):
    if o_.name not in COL.objects: pass
MARK_TOP = 100 * SC
# ------------------------------------------------------------------ lights
def light(name, kind, loc, target, energy, size=1.0, size_y=None, col=(1, 1, 1), spot=None):
    L = bpy.data.lights.new(name, kind); L.energy = energy; L.color = col
    if kind == 'AREA':
        L.shape = 'RECTANGLE'; L.size = size; L.size_y = size_y or size
    if kind == 'SPOT': L.spot_size = math.radians(spot or 20); L.spot_blend = 0.35; L.shadow_soft_size = 0.05
    ob = link(bpy.data.objects.new(name, L)); ob.location = loc
    ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y'); ob.visible_camera = False; return ob
KEY = light('key', 'AREA', (-7, -9, 8.5), (0, 0, 2.6), 3200, 1.2, 3.5, col=(1, 0.96, 0.92))
RIML = light('rimL', 'AREA', (-6.5, 4.5, 4.0), (0, 0, 3), 2600, 0.6, 7.0, col=(0.85, 0.92, 1))
RIMR = light('rimR', 'AREA', (6.5, 4.5, 4.0), (0, 0, 3), 2600, 0.6, 7.0, col=(0.85, 0.92, 1))
TOP = light('top', 'AREA', (0, -3, 12), (0, -1, 0), 900, 4.0, 1.2)
SETK = light('setkey', 'AREA', (-5, -16, 7), (0, -7, 2), 0, 3.0, col=(1, 0.97, 0.94))
BEAM = light('beam', 'SPOT', (0, -7, 15), (0, -0.4, 3.2), 0, spot=17)
SWEEP = light('sweep', 'AREA', (-12, -7, 5.5), (0, 0, 3), 0, 0.4, 9.0)
def energy(ob, pts):
    for f, e in pts: ob.data.energy = e; ob.data.keyframe_insert('energy', frame=f)
    for fc in ob.data.animation_data.action.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
# ------------------------------------------------------------------ haze: big soft cards behind and around the mark (camera rays only)
HZ = bpy.data.materials.new('haze'); n, l = nt(HZ); n.remove(n['Principled BSDF']); o = n['Material Output']
tr = n.new('ShaderNodeBsdfTransparent'); e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (0.6, 0.66, 0.78, 1); ad = n.new('ShaderNodeAddShader')
gc = n.new('ShaderNodeTexCoord'); gs = n.new('ShaderNodeSeparateXYZ'); l.new(gc.outputs['Generated'], gs.inputs[0])
gr = n.new('ShaderNodeMapRange'); gr.inputs['From Min'].default_value = 0.0; gr.inputs['From Max'].default_value = 0.75; gr.inputs['To Min'].default_value = 1.0; gr.inputs['To Max'].default_value = 0.0; l.new(gs.outputs['Z'], gr.inputs['Value'])
nzh = n.new('ShaderNodeTexNoise'); nzh.inputs['Scale'].default_value = 2.2; nzh.inputs['Detail'].default_value = 4; nzh.inputs['Roughness'].default_value = 0.6
nzm = n.new('ShaderNodeMapRange'); nzm.inputs['From Min'].default_value = 0.35; nzm.inputs['From Max'].default_value = 0.75; l.new(nzh.outputs['Fac'], nzm.inputs['Value'])
hm = n.new('ShaderNodeMath'); hm.operation = 'MULTIPLY'; l.new(gr.outputs['Result'], hm.inputs[0]); l.new(nzm.outputs['Result'], hm.inputs[1])
HZS_ = n.new('ShaderNodeMath'); HZS_.operation = 'MULTIPLY'; HZS_.inputs[1].default_value = 0.028; l.new(hm.outputs[0], HZS_.inputs[0]); l.new(HZS_.outputs[0], e.inputs['Strength'])
l.new(tr.outputs[0], ad.inputs[0]); l.new(e.outputs[0], ad.inputs[1]); l.new(ad.outputs[0], o.inputs['Surface']); HZS = HZS_.inputs[1]
for k, (x, y, rz, w_, h_) in enumerate([(0, 8, 0, 44, 9), (0, -12.5, 0, 50, 3.5)]):
    hz = quad(f'haze{k}', w_, h_, HZ); hz.location = (x, y, h_ / 2 - 0.05); hz.rotation_euler = (0, 0, rz); camera_only(hz)
SOFT = emis('softbox', (1.0, 0.98, 0.95), 2.2)
for k, (loc, rot, w_, h_) in enumerate([((0, -24, 7.5), (math.radians(70), 0, 0), 22, 5)]):
    v = [(-w_ / 2, -h_ / 2, 0), (w_ / 2, -h_ / 2, 0), (w_ / 2, h_ / 2, 0), (-w_ / 2, h_ / 2, 0)]; sb = mesh_obj(f'softbox{k}', v, [(0, 1, 2, 3)], None, [SOFT])
    sb.location = loc; sb.rotation_euler = rot; sb.visible_camera = False; sb.visible_diffuse = False; sb.visible_shadow = False; sb.visible_transmission = False
# beam cone (the quiet beat, and the end)
def cone(name, r0, r1, hgt, mat, seg=48):
    v = [(r0 * math.cos(2 * math.pi * k / seg), r0 * math.sin(2 * math.pi * k / seg), 0) for k in range(seg)] + [(r1 * math.cos(2 * math.pi * k / seg), r1 * math.sin(2 * math.pi * k / seg), -hgt) for k in range(seg)]
    f = [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)]; return mesh_obj(name, v, f, None, [mat])
BM, BMS, _ = haze_mat('beam', (1.0, 0.95, 0.9), 0.0, noise=3.0)
BCONE = cone('beam_cone', 0.15, 4.2, 15.5, BM); BCONE.location = (0, -7, 15); BCONE.rotation_mode = 'QUATERNION'
BCONE.rotation_quaternion = (Vector((0, -0.4, 3.2)) - Vector((0, -7, 15))).to_track_quat('-Z', 'Y'); camera_only(BCONE)
def beam_strength(pts):
    for f, e in pts: BMS.default_value = e; BMS.keyframe_insert('default_value', frame=f)
# ------------------------------------------------------------------ cameras
CAMS = []
def camera(name, f0, f1, fn, fstop=2.8, pad=2):
    """fn(f) -> (pos, target, lens[, roll]); keyed every frame, quaternion, focus on the target"""
    cd = bpy.data.cameras.new(name); cd.sensor_width = 36; cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.aperture_blades = 7; cd.clip_end = 500
    ob = link(bpy.data.objects.new(name, cd)); ob.rotation_mode = 'QUATERNION'; prev = None
    for f in range(f0 - pad, f1 + pad):
        r = fn(f); pos, tgt, lens = Vector(r[0]), Vector(r[1]), r[2]; roll = r[3] if len(r) > 3 else 0
        q = (tgt - pos).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), roll)
        if prev is not None and q.dot(prev) < 0: q.negate()
        prev = q; ob.location = pos; ob.rotation_quaternion = q; ob.keyframe_insert('location', frame=f); ob.keyframe_insert('rotation_quaternion', frame=f)
        cd.lens = lens; cd.keyframe_insert('lens', frame=f); cd.dof.focus_distance = (tgt - pos).length; cd.dof.keyframe_insert('focus_distance', frame=f)
    finish_interp(ob); finish_interp(cd)
    m = S.timeline_markers.new(name, frame=f0); m.camera = ob; CAMS.append((f0, f1, ob)); return ob
def shake(f, f_hit, amp, decay=5.0, freq=(23, 31, 17)):
    t = (f - f_hit) / FPS
    if t < 0: return Vector((0, 0, 0))
    a = amp * math.exp(-t * decay); return Vector((a * math.sin(t * freq[0] + 1), a * 0.6 * math.sin(t * freq[1] + 2), a * math.sin(t * freq[2] + 0.5)))
def orbit(angle_deg, radius, z, c=(0, 0, 0)):
    a = math.radians(angle_deg); return Vector((c[0] + radius * math.sin(a), c[1] - radius * math.cos(a), z))
# ================================================================== SHOT TABLE (film frames)
SH = dict(A=(0, 86), B=(86, 170), C=(170, 239), D=(239, 361), E=(361, 413), FG=(413, 566), H=(566, 666), IJ=(666, 793),
          K1=(793, 821), K2=(821, 870), K3=(870, 912), L=(912, 965), M=(965, 1044), N=(1044, NF))
LAND = 8   # the mark lands on frame 8 (0.27 s, under "POWER.")
# ---------------- A: landing
def mark_z(f):
    t = (LAND - f) / FPS
    return max(0.0, 4.9 * 3.2 * t * t) if f < LAND else 0.0
anim(MRIG, 0, 20, lambda f: dict(loc=(0, 0, mark_z(f))), pad=3)
MRIG.location = (0, 0, 0)
def camA(f):
    if f <= LAND:   # low macro sliding along the lacquer's lower right edge as the mark comes down
        x = lerp(3.55, 2.75, f / LAND); return (Vector((x, -1.25, 0.32)) + shake(f, LAND, 0), (x - 0.9, -0.45, 0.55), 24)
    u = eout((f - LAND) / 34, 3); pos = vlerp((2.75, -1.25, 0.32), (-3.6, -20.5, 2.0), u)
    drift = (f - LAND - 34) / FPS if f > LAND + 34 else 0; pos = pos + Vector((drift * 0.55, drift * 0.35, drift * 0.05))
    tgt = vlerp((1.85, -0.45, 0.55), (0, 0, 2.9), eout((f - LAND) / 30, 2)); lens = lerp(24, 36, eout((f - LAND) / 40, 2))
    return (pos + shake(f, LAND, 0.16 * (1 - u * 0.6)), tgt + shake(f, LAND, 0.05), lens)
camera('camA', *SH['A'], camA, fstop=2.0)
# shockwave value + emissive ring + dust ring card + debris specks
n_ = FL.node_tree.nodes
for f in range(0, 90):
    t = (f - LAND) / FPS; n_['shockT'].outputs[0].default_value = t; n_['shockT'].outputs[0].keyframe_insert('default_value', frame=f)
    n_['shockA'].outputs[0].default_value = (0.035 * math.exp(-max(0, t) * 1.6) if t >= 0 else 0); n_['shockA'].outputs[0].keyframe_insert('default_value', frame=f)
n_['shockA'].outputs[0].default_value = 0; n_['shockA'].outputs[0].keyframe_insert('default_value', frame=95)
RINGM, RINGE, _ = haze_mat('shock_ring', (1.0, 0.85, 0.7), 0.0)
def disc(name, r0, r1, mat, seg=96):
    v = [(r0 * math.cos(2 * math.pi * k / seg), r0 * math.sin(2 * math.pi * k / seg), 0) for k in range(seg)] + [(r1 * math.cos(2 * math.pi * k / seg), r1 * math.sin(2 * math.pi * k / seg), 0) for k in range(seg)]
    f = [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)]
    uv = []
    for k in range(seg): uv += [(0, 0), (0, 0), (1, 1), (1, 1)]
    return mesh_obj(name, v, f, uv, [mat])
# dust ring: an annulus with radial gradient x noise, lifted, expanding
DUSTM = bpy.data.materials.new('dust'); n, l = nt(DUSTM); n.remove(n['Principled BSDF']); o = n['Material Output']
tr = n.new('ShaderNodeBsdfTransparent'); df = n.new('ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (0.5, 0.48, 0.45, 1)
mx = n.new('ShaderNodeMixShader'); uvn = n.new('ShaderNodeUVMap'); sepd = n.new('ShaderNodeSeparateXYZ'); l.new(uvn.outputs[0], sepd.inputs[0])
pb = n.new('ShaderNodeMath'); pb.operation = 'SINE'; mul_ = n.new('ShaderNodeMath'); mul_.operation = 'MULTIPLY'; mul_.inputs[1].default_value = math.pi; l.new(sepd.outputs['X'], mul_.inputs[0]); l.new(mul_.outputs[0], pb.inputs[0])
nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 6
m1 = n.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; l.new(pb.outputs[0], m1.inputs[0]); l.new(nz.outputs['Fac'], m1.inputs[1])
DUSTA = n.new('ShaderNodeMath'); DUSTA.operation = 'MULTIPLY'; DUSTA.inputs[1].default_value = 0.0; l.new(m1.outputs[0], DUSTA.inputs[0])
l.new(DUSTA.outputs[0], mx.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); l.new(df.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs['Surface'])
DUST = disc('dust_ring', 1.0, 1.6, DUSTM); DUST.location = (0, -0.2, 0.06)
RING = disc('shock_ring', 1.0, 1.12, RINGM); RING.location = (0, -0.2, 0.015); camera_only(RING)
for f in range(LAND - 1, 80):
    t = max(0, (f - LAND) / FPS); s_ = 1.6 + 15 * eout(t / 1.2, 2)
    DUST.scale = (s_ * 0.9, s_ * 0.9, 1); DUST.location.z = 0.06 + 0.5 * eout(t / 1.5, 2); DUST.keyframe_insert('scale', frame=f); DUST.keyframe_insert('location', frame=f)
    DUSTA.inputs[1].default_value = (0.75 * math.exp(-t * 1.3) if f >= LAND else 0); DUSTA.inputs[1].keyframe_insert('default_value', frame=f)
    rs = 1.5 + 16 * t; RING.scale = (rs, rs, 1); RING.keyframe_insert('scale', frame=f)
    RINGE.default_value = (2.4 * math.exp(-t * 3.0) if f >= LAND else 0); RINGE.keyframe_insert('default_value', frame=f)
finish_interp(DUST); finish_interp(RING)
visible(DUST, [(LAND, 86)]); visible(RING, [(LAND, 60)])
DEB = principled('debris', (0.35, 0.33, 0.31), 0.6)
for k in range(70):
    a = random.uniform(0, 2 * math.pi); r0 = random.uniform(1.0, 2.6); sp = random.uniform(3, 9); vz = random.uniform(1.5, 5.5); sz = random.uniform(0.015, 0.05)
    d = box(f'deb{k}', sz, sz * random.uniform(.6, 1.4), sz * random.uniform(.6, 1.4), DEB); x0 = Vector((r0 * math.cos(a), -0.2 + r0 * math.sin(a) * 0.6, 0.05))
    def fn(f, a=a, sp=sp, vz=vz, x0=x0):
        t = max(0, (f - LAND) / FPS); hor = sp * (1 - math.exp(-t * 2.2)) / 2.2; z = max(0.02, x0.z + vz * t - 4.9 * t * t)
        return dict(loc=(x0.x + math.cos(a) * hor, x0.y + math.sin(a) * hor, z), rot=(t * 9 * sp, t * 7, t * 5))
    anim(d, LAND, 70, fn, pad=1); visible(d, [(LAND, 86)])
# ---------------- B: orbit, screens behind the mark playing POWER's edits
SCR = []
for k, (clip, ang, vert) in enumerate([('bt', -62, False), ('il', -32, False), ('le', 0, True), ('re', 32, False), ('lc', 62, False)]):
    w_, h_ = (2.7, 4.8) if vert else (5.2, 2.925); rig = empty(f'scr{k}'); a = math.radians(ang); rig.location = (9.5 * math.sin(a), 9.5 * math.cos(a) + 1.5, 3.4 if not vert else 3.2)
    rig.rotation_euler = (0, 0, -a); m = screen_mat(f'scrm{k}', clip, 86, 0, cyclic=clip in ('bt', 'lc'), strength=0)
    q = quad(f'scrq{k}', w_, h_, m); q.parent = rig; bz = box(f'scrb{k}', w_ + 0.12, 0.1, h_ + 0.12, BEZEL, (0, 0.06, 0)); bz.parent = rig
    on = [90, 98, 107, 116, 128][[1, 3, 2, 0, 4][k]]; es = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
    for f, v in [(on - 1, 0), (on, 3.5), (on + 1, 0.6), (on + 2, 2.8), (on + 4, 1.9)]: es.default_value = v; es.keyframe_insert('default_value', frame=f)
    for c in (q, bz): visible(c, [(86, 170)])
    SCR.append((rig, m))
camera('camB', *SH['B'], lambda f: (orbit(lerp(-42, -8, ease((f - 86) / 84)), lerp(17.5, 15.0, (f - 86) / 84), lerp(1.4, 2.6, ease((f - 86) / 84))), (0, 0, lerp(2.4, 3.1, (f - 86) / 84)), 32), fstop=2.8)
# ---------------- C: endless feed of phones, slams to a stop on POWER's edit; IMPOSSIBLE drops in with rigid-body physics
FEED = empty('feed_rig', (0, -3.0, 0)); FM = []
feed_clips = [('iv', 0), ('rv', 20), ('le', 90), ('iv', 120), ('il', 30), ('rv', 50), ('le', 130), ('iv', 160), ('il', 200), ('il', 300)]
for k, (c, off) in enumerate(feed_clips):
    FM.append(screen_mat(f'feedm{k}', c, 170, off, cyclic=False, strength=1.6))
PW_, PH_ = 1.0, 1.78; COLS, ROWS = 7, 30; TARGET = (3, 3)
TM = screen_mat('feed_target', 'le', 176, 0, strength=1.8)
for cx in range(COLS):
    for ry in range(ROWS):
        rig = empty(f'ph{cx}_{ry}', ((cx - 3) * 1.16, 0, ry * 1.96)); rig.parent = FEED
        m = TM if (cx, ry) == TARGET else FM[(cx * 7 + ry * 3) % len(FM)]
        q = quad(f'phq{cx}_{ry}', PW_ * 0.94, PH_ * 0.95, m); q.parent = rig; q.location = (0, -0.045, 0)
        b = box(f'phb{cx}_{ry}', PW_, 0.08, PH_, BEZEL); b.parent = rig
        visible(q, [SH['C']]); visible(b, [SH['C']])
STOP = fr(ws(23))   # the wall stops dead on "impossible"
BASE_STOP = 2.6 - TARGET[1] * 1.96     # the target phone stops centred at z = 2.6
def feed_z(f):
    if f < STOP: dt = (STOP - f) / FPS; return BASE_STOP - (30 * dt + 25 * dt * dt)
    t = (f - STOP) / FPS; return BASE_STOP + 0.22 * math.exp(-t * 9) * math.sin(t * 34)
anim(FEED, 170, 239, lambda f: dict(loc=(0, -3.0, feed_z(f))), pad=2)
def camC(f):
    if f < STOP: return (Vector((0.4, -9.2, 2.5)), (0, -3, 2.6), 40, math.radians(-2))
    u = eout((f - STOP) / 18, 3); pos = vlerp((0.4, -9.2, 2.5), (0.0, -15.2, 1.9), u) + shake(f, STOP, 0.08, 8)
    return (pos, vlerp((0, -3, 2.6), (0, -5.5, 1.6), u), lerp(40, 31, u), math.radians(lerp(-2, 0, u)))
camera('camC', *SH['C'], camC, fstop=2.4)
energy(SETK, [(169, 0), (170, 1800), (238, 1800), (239, 0)])
# ---------------- text helpers
FONT9 = bpy.data.fonts.load(A + 'fonts/Montserrat-900.ttf'); FONT8 = bpy.data.fonts.load(A + 'fonts/Montserrat-800.ttf')
def text_mesh(body, size, depth, bevel=0.015, font=FONT9, spacing=1.0):
    cu = bpy.data.curves.new('t_' + body, 'FONT'); cu.body = body; cu.font = font; cu.size = size; cu.extrude = depth - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 2
    cu.align_x = 'CENTER'; cu.space_character = spacing; ob = link(bpy.data.objects.new('tmp', cu)); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
    zmin = min(v.co.z for v in bm.verts); bmesh.ops.translate(bm, vec=Vector((0, 0, -zmin)), verts=bm.verts)
    bm.to_mesh(me); bm.free(); return me
def text_obj(name, body, size, depth, mat, **kw):
    me = text_mesh(body, size, depth, **kw); me.materials.append(mat); o = link(bpy.data.objects.new(name, me)); smooth(o, 0.7); return o
def split_parts(me, centre=False):
    """split a mesh into its loose parts -> list of (mesh, centroid) with each part's origin at its bounding-box bottom centre"""
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); seen = set(); parts = []
    for v in bm.verts:
        if v.index in seen: continue
        stack = [v]; comp = set()
        while stack:
            x = stack.pop()
            if x.index in comp: continue
            comp.add(x.index)
            for e in x.link_edges: stack.append(e.other_vert(x))
        seen |= comp; parts.append(comp)
    out = []
    for comp in parts:
        b2 = bm.copy(); b2.verts.ensure_lookup_table(); bmesh.ops.delete(b2, geom=[b2.verts[i] for i in range(len(b2.verts)) if i not in comp], context='VERTS')
        xs = [v.co for v in b2.verts]; c = Vector(((min(p.x for p in xs) + max(p.x for p in xs)) / 2, (min(p.y for p in xs) + max(p.y for p in xs)) / 2, (min(p.z for p in xs) + max(p.z for p in xs)) / 2 if centre else min(p.z for p in xs)))
        bmesh.ops.translate(b2, vec=-c, verts=b2.verts); m2 = bpy.data.meshes.new('part'); b2.to_mesh(m2); b2.free()
        for mt in me.materials: m2.materials.append(mt)
        out.append((m2, c))
    bm.free(); out.sort(key=lambda p: p[1].x); return out
def rigid_sim(objs, f0, f1, setup, floor_z=0.0, substeps=20):
    """run Blender's rigid-body solver on copies in a throw-away scene; returns {name: [matrix_world per frame f0..f1]}"""
    sc = bpy.data.scenes.new('sim'); sc.frame_start = f0; sc.frame_end = f1
    with bpy.context.temp_override(scene=sc):
        bpy.ops.rigidbody.world_add()
    rw = sc.rigidbody_world; rw.substeps_per_frame = substeps; rw.solver_iterations = 30; rw.point_cache.frame_start = f0; rw.point_cache.frame_end = f1
    rw.collection = bpy.data.collections.new('rbw'); sc.collection.children.link(rw.collection)
    fl = bpy.data.objects.new('simfloor', bpy.data.meshes.new('sf')); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.to_mesh(fl.data); bm.free()
    fl.scale = (200, 200, 2); fl.location = (0, 0, floor_z - 1); rw.collection.objects.link(fl)
    copies = {}
    for o in objs:
        c = bpy.data.objects.new('sim_' + o.name, o.data); rw.collection.objects.link(c); c.location = o.location.copy(); c.rotation_euler = o.rotation_euler.copy(); c.scale = o.scale.copy(); copies[o.name] = c
    for c in [fl] + list(copies.values()):
        with bpy.context.temp_override(scene=sc, view_layer=sc.view_layers[0], object=c, active_object=c, selected_objects=[c]):
            bpy.ops.rigidbody.object_add()
    fl.rigid_body.type = 'PASSIVE'; fl.rigid_body.friction = 0.9; fl.rigid_body.restitution = 0.15; fl.rigid_body.collision_collections = [True] * 20
    setup(copies, sc)
    rec = {k: [] for k in copies}
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        for k, c in copies.items(): rec[k].append(c.matrix_world.copy())
    bpy.data.scenes.remove(sc); return rec
def bake_rec(ob, rec, f0, frames, tmap=lambda f: f):
    """key ob from recorded matrices; tmap: film frame -> (fractional) sim frame index"""
    ob.rotation_mode = 'QUATERNION'; prev = None
    for f in frames:
        x = min(len(rec) - 1.0, max(0.0, tmap(f) - f0)); i = int(x); j = min(i + 1, len(rec) - 1); u = x - i
        l0, r0, _ = rec[i].decompose(); l1, r1, _ = rec[j].decompose(); q = r0.slerp(r1, u)
        if prev is not None and q.dot(prev) < 0: q.negate()
        prev = q; ob.location = l0.lerp(l1, u); ob.rotation_quaternion = q; ob.keyframe_insert('location', frame=f); ob.keyframe_insert('rotation_quaternion', frame=f)
    finish_interp(ob)
# IMPOSSIBLE: yellow lacquer letters dropped one by one, real rigid bodies on the floor
imp = text_mesh('IMPOSSIBLE', 1.2, 0.55, 0.03, spacing=1.12); IMPO = []
for k, (pm_, c) in enumerate(split_parts(imp)):
    pm_.materials.clear(); pm_.materials.append(YEL); o = link(bpy.data.objects.new(f'imp{k}', pm_)); smooth(o, 0.7)
    o.location = Vector((c.x, -6.4, 3.7 + 0.12 * k)); o.rotation_euler = (random.uniform(-.02, .02), random.uniform(-.05, .05), random.uniform(-.03, .03)); IMPO.append((o, c))
IMP_REL = [fr(ws(23)) + 1 + int(k * 1.2) for k in range(len(IMPO))]
# Bullet (box or convex-hull shapes) settled most glyphs on their sides, unreadable; so each letter is integrated here instead: released at 6 m/s,
# gravity 9.81, floor contact with restitution 0.3 (two small bounces), and a damped rock about its base edge excited by each impact.
for k, (o, c) in enumerate(IMPO):
    rng = random.Random(100 + k); z = o.location.z; v = -6.0; tilt_a = rng.uniform(0.07, 0.14) * rng.choice((-1, 1)); yaw = rng.uniform(-0.06, 0.06); hits = []
    o.rotation_mode = 'XYZ'; dt = 1 / FPS / 10; fz = {}
    for f in range(IMP_REL[k], 244):
        for _ in range(10):
            v -= 9.81 * dt; z += v * dt
            if z < 0:
                z = 0.0; hits.append(f) if abs(v) > 0.8 else None; v = -v * 0.3 if abs(v) > 0.8 else 0.0
        fz[f] = z
    t_hit = hits[0] if hits else 243
    for f in range(150, 244):
        zz = fz.get(f, o.location.z if f < IMP_REL[k] else 0.0) if f >= IMP_REL[k] else 3.7 + 0.12 * k
        th = 0.0
        if f >= t_hit:
            t = (f - t_hit) / FPS; th = tilt_a * math.exp(-t * 3.2) * math.sin(t * 13.0 + 0.3)
        o.location = (c.x, -6.4, zz); o.rotation_euler = (th, rng.uniform(-0.004, 0.004), yaw * (1 - math.exp(-max(0, f - t_hit) / 4)))
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    finish_interp(o); visible(o, [(IMP_REL[k] - 1, 239)])
IMP_HITS = [None] * len(IMPO)
# ---------------- D: a sheet of paper in a spotlight; the script is typed as he says it; it folds into the shape of a phone screen
PAPW, PAPH = 2.2, 2.2 * 1.4145; FW = 0.105 * PAPW
PAPER = bpy.data.materials.new('paper'); n, l = nt(PAPER); p = n['Principled BSDF']; p.inputs['Roughness'].default_value = 0.55
pc = texnode(n, A + 'tex/Paper001/Paper001_2K-JPG_Color.jpg'); ink = n.new('ShaderNodeTexImage')
pim = bpy.data.images.load(TX + 'paper/0236.png', check_existing=True); pim.source = 'SEQUENCE'; ink.image = pim; u = ink.image_user
u.frame_duration = 136; u.frame_start = 236; u.frame_offset = 235; u.use_auto_refresh = True
mixp = n.new('ShaderNodeMixRGB'); l.new(ink.outputs['Alpha'], mixp.inputs[0]); l.new(pc.outputs['Color'], mixp.inputs[1]); l.new(ink.outputs['Color'], mixp.inputs[2]); l.new(mixp.outputs[0], p.inputs['Base Color'])
p.inputs['Emission Color'].default_value = (1, 1, 1, 1); l.new(mixp.outputs[0], p.inputs['Emission Color']); PAPE = p.inputs['Emission Strength']; PAPE.default_value = 0.0
PRIG = empty('paper_rig')
uL, uR = FW / PAPW, 1 - FW / PAPW
pmid = quad('paper_mid', PAPW - 2 * FW, PAPH, PAPER, uL, uR); pmid.parent = PRIG
hl = empty('hingeL'); hl.parent = PRIG; hl.location = (-(PAPW / 2 - FW), 0, 0); pl_ = quad('paper_l', FW, PAPH, PAPER, 0, uL); pl_.parent = hl; pl_.location = (-FW / 2, 0, 0)
hr = empty('hingeR'); hr.parent = PRIG; hr.location = ((PAPW / 2 - FW), 0, 0); pr_ = quad('paper_r', FW, PAPH, PAPER, uR, 1); pr_.parent = hr; pr_.location = (FW / 2, 0, 0)
FOLD0 = fr(ws(38)) + 9
def paper_fn(f):
    t = (f - 239) / FPS; return dict(loc=(0.05 * math.sin(t * 1.3), -6.0, 2.45 + 0.06 * math.sin(t * 2.1)), rot=(0.05 * math.sin(t * 0.9), 0, -0.1 + 0.06 * t))
anim(PRIG, 239, 361, paper_fn)
anim(hl, 239, 361, lambda f: dict(rot=(0, 0, -math.radians(178) * ease((f - FOLD0) / 6))))
anim(hr, 239, 361, lambda f: dict(rot=(0, 0, math.radians(178) * ease((f - FOLD0 - 2) / 6))))
for f, v in [(239, 0.0), (FOLD0 + 8, 0.0), (FOLD0 + 12, 0.9), (360, 0.6)]: PAPE.default_value = v; PAPE.keyframe_insert('default_value', frame=f)
# the phone bezel snaps round the folded sheet
pw_in, ph_in = PAPW - 2 * FW, PAPH
bzme = curve_solid('bezel', [rrect(-pw_in / 2 - 0.09, -ph_in / 2 - 0.09, pw_in / 2 + 0.09, ph_in / 2 + 0.09, 0.28, 10), list(reversed(rrect(-pw_in / 2 + 0.01, -ph_in / 2 + 0.01, pw_in / 2 - 0.01, ph_in / 2 - 0.01, 0.2, 10)))],
                   0.03, 0.03, 2, to=lambda x, y: (x, y)); bzme.materials.append(BEZEL)
BZ = link(bpy.data.objects.new('phone_bezel', bzme)); BZ.parent = PRIG; smooth(BZ, 0.7)
anim(BZ, 239, 361, lambda f: dict(scale=lerp(1.35, 1.0, eout((f - FOLD0 - 8) / 6, 3)) if f >= FOLD0 + 8 else 1.35, loc=(0, 0.01, 0)))
for o_ in (pmid, pl_, pr_): visible(o_, [SH['D']])
visible(BZ, [(FOLD0 + 8, 361)])
PSPOT = light('paper_spot', 'SPOT', (0.6, -9.0, 9.5), (0, -6.0, 2.4), 0, spot=26)
energy(PSPOT, [(238, 0), (239, 9000), (360, 9000), (361, 0)])
BEAM_TGT_D = Vector((0, -6.0, 2.45))
camera('camD', *SH['D'], lambda f: ((lerp(-0.9, 0.5, (f - 239) / 122), lerp(-15.6, -13.9, ease((f - 239) / 122)), lerp(2.2, 2.5, (f - 239) / 122)), (0, -6.0, 2.45), 42), fstop=2.0)
# ---------------- E: the raw clip is sliced by a red laser and re-assembles as the finished edit; EDIT lands in chrome
NSL = 6; PANW, PANH = 4.8, 2.7; PANZ = 2.75
SLM = principled('slice', (0, 0, 0), 0.12, coat=0.4); n, l = nt(SLM); p = n['Principled BSDF']
t_raw = seq_node(n, 'rr', 355); t_ed = seq_node(n, 're', 395); SWAP = n.new('ShaderNodeMixRGB'); SWAP.name = 'swap'
l.new(t_raw.outputs['Color'], SWAP.inputs[1]); l.new(t_ed.outputs['Color'], SWAP.inputs[2]); l.new(SWAP.outputs[0], p.inputs['Emission Color']); SLE = p.inputs['Emission Strength']
LZ0, LZ1 = fr(ws(41)) - 2, fr(ws(42)) + 4      # laser sweeps on "We edit"
REA = fr(ws(43)) + 1
for f, v in [(354, 0), (REA - 2, 0), (REA + 2, 1)]: SWAP.inputs[0].default_value = v; SWAP.inputs[0].keyframe_insert('default_value', frame=f)
for f, v in [(354, 1.7), (REA - 1, 1.7), (REA + 1, 5.0), (REA + 6, 2.0)]: SLE.default_value = v; SLE.keyframe_insert('default_value', frame=f)
SLR = empty('slices', (0, -7.0, PANZ))
for k in range(NSL):
    hh = PANH / NSL; q = quad(f'sl{k}', PANW, hh * 0.995, SLM, 0, 1, 1 - (k + 1) / NSL, 1 - k / NSL); q.parent = SLR; zc = PANH / 2 - hh * (k + 0.5)
    cut = lerp(LZ0, LZ1, (k + 1) / NSL); sgn = -1 if k % 2 else 1
    def fn(f, k=k, zc=zc, cut=cut, sgn=sgn):
        o_ = ease((f - cut) / 4) * (1 - ease((f - REA + 3) / 5)); return dict(loc=(sgn * (0.35 + 0.12 * k) * o_, -0.25 * k * o_, zc + 0.06 * (k - 2.5) * o_), rot=(0, 0.04 * sgn * o_, 0.05 * sgn * o_))
    anim(q, 361, 413, fn); visible(q, [SH['E']])
bz2 = box('panel_bezel', PANW + 0.1, 0.06, PANH + 0.1, BEZEL); bz2.parent = SLR; bz2.location = (0, 0.06, 0)
anim(bz2, 361, 413, lambda f: dict(scale=(1, 1, 1) if not (LZ0 <= f < REA) else (1, 1, 1), loc=(0, 0.06 + 2.0 * ease((f - LZ0) / 4) * (1 - ease((f - REA + 3) / 4)), 0))); visible(bz2, [SH['E']])
LASM = emis('laser', (1.0, 0.04, 0.06), 60.0); LAS = box('laser', PANW + 3.0, 0.012, 0.012, LASM); LG, LGS, _ = haze_mat('laser_glow', (1, 0.05, 0.08), 3.0)
lg = quad('laser_glow', PANW + 3.0, 0.3, LG); lg.parent = LAS; lg.location = (0, -0.02, 0); camera_only(lg)
anim(LAS, 361, 413, lambda f: dict(loc=(0, -7.12, PANZ + PANH / 2 + 0.1 - (PANH + 0.2) * ease((f - LZ0) / (LZ1 - LZ0))))); visible(LAS, [(LZ0 - 1, LZ1 + 2)]); visible(lg, [(LZ0 - 1, LZ1 + 2)])
EDM = text_obj('EDIT', 'EDIT', 1.05, 0.35, CHROME); EDHIT = fr(ws(42)) + 3
anim(EDM, 361, 413, lambda f: dict(loc=(0, -7.6, max(0, 3.5 * (1 - ein((f - EDHIT + 6) / 6, 2))) if f < EDHIT else 0.0), scale=(1, 1, 1 - 0.08 * math.exp(-(f - EDHIT) / 2.5) if f >= EDHIT else 1)))
visible(EDM, [(EDHIT - 6, 413)])
energy(SETK, [(360, 0), (361, 2400), (412, 2400), (413, 0)])
camera('camE', *SH['E'], lambda f: (vlerp((-2.6, -17.0, 1.2), (-1.2, -15.6, 1.4), ease((f - 361) / 52)) + shake(f, EDHIT, 0.07, 7), (0, -7.0, 1.7), 34), fstop=2.4)
# ---------------- F/G: a cinema-size 16:9 slab (long form) that rolls 90 degrees into 9:16; three 9:16 slabs land one per word
CINE = empty('cine', (-3.4, -4.0, 3.75)); CINE.rotation_euler = (0, 0, math.radians(14))
CM = principled('cine_m', (0, 0, 0), 0.1, coat=0.4); n, l = nt(CM); p = n['Principled BSDF']; ta = seq_node(n, 'il', 413, 30); tb = seq_node(n, 'le', 478, 20)
uvn = n.new('ShaderNodeTexCoord'); mpp = n.new('ShaderNodeMapping'); mpp.inputs['Rotation'].default_value[2] = math.pi / 2; mpp.inputs['Location'].default_value[0] = 1
l.new(uvn.outputs['UV'], mpp.inputs['Vector']); l.new(mpp.outputs['Vector'], tb.inputs['Vector'])
CSW = n.new('ShaderNodeMixRGB'); l.new(ta.outputs['Color'], CSW.inputs[1]); l.new(tb.outputs['Color'], CSW.inputs[2]); l.new(CSW.outputs[0], p.inputs['Emission Color']); CE = p.inputs['Emission Strength']
ROLL0 = fr(ws(50)) - 2
for f, v in [(412, 0), (ROLL0 + 4, 0), (ROLL0 + 6, 1)]: CSW.inputs[0].default_value = v; CSW.inputs[0].keyframe_insert('default_value', frame=f)
for f, v in [(412, 2.0), (ROLL0 + 3, 2.0), (ROLL0 + 5, 6.0), (ROLL0 + 9, 2.0), (565, 1.4)]: CE.default_value = v; CE.keyframe_insert('default_value', frame=f)
cq = quad('cine_q', 9.6, 5.4, CM); cq.parent = CINE; cb = box('cine_b', 9.75, 0.16, 5.55, BEZEL, (0, 0.09, 0)); cb.parent = CINE
def cine_fn(f):
    u = ease((f - ROLL0) / 10); return dict(loc=(lerp(-3.4, -1.0, u), lerp(-4.0, -2.0, u), lerp(3.75, 5.05, u)), rot=(0, -math.pi / 2 * u, math.radians(lerp(14, 0, u))))
anim(CINE, 413, 566, cine_fn)
for o_ in (cq, cb): visible(o_, [SH['FG']])
DOMS = []
for k, (clip, off, wi) in enumerate([('le', 40, 53), ('iv', 0, 54), ('rv', 0, 56)]):   # reels, TikToks, shorts
    rig = empty(f'dom{k}'); m = screen_mat(f'domm{k}', clip, fr(ws(wi)) - 3, off, strength=2.0); q = quad(f'domq{k}', 2.2, 3.91, m); q.parent = rig; q.location = (0, -0.07, 1.955)
    b = box(f'domb{k}', 2.3, 0.12, 4.01, BEZEL, (0, 0, 2.005)); b.parent = rig; hit = fr(ws(wi)) + 2; x = (k - 1) * 3.0
    def fn(f, hit=hit, x=x):
        if f < hit: return dict(loc=(x, -9.0, 7.0 * (1 - ein((f - hit + 7) / 7, 2))), rot=(math.radians(-14) * (1 - ein((f - hit + 7) / 7)), 0, 0))
        t = (f - hit) / FPS; return dict(loc=(x, -9.0, 0), rot=(math.radians(5) * math.exp(-t * 5) * math.sin(t * 22), 0, 0))
    anim(rig, 413, 566, fn); hitk = hit
    for o_ in (q, b): visible(o_, [(hit - 7, 566)])
    DOMS.append(hit)
energy(SETK, [(412, 0), (413, 900), (565, 1400), (566, 0)])
def camFG(f):
    u = ease((f - ROLL0 + 2) / 40)
    pos = vlerp((3.0, -19.5, 1.5), (0.3, -21.5, 1.2), u) + Vector((lerp(0, 0.6, (f - 413) / 153), 0, 0)); tgt = vlerp((-2.2, -4.0, 3.4), (0, -6.0, 2.6), u)
    sh = sum((shake(f, h_, 0.05, 7) for h_ in DOMS), Vector((0, 0, 0)))
    return (pos + sh, tgt, lerp(33, 28, u))
camera('camFG', *SH['FG'], camFG, fstop=3.2)
# ---------------- H: MOTION, caption chips and a chrome 3D orbit the mark
MOT = text_obj('MOTION', 'MOTION', 1.0, 0.3, WHITE); CHIPS = []
for k in range(3):
    from_img = TX + f'chip_{k}.png'; im = img(from_img); asp = im.size[0] / im.size[1]
    cm = principled(f'chip{k}', (0, 0, 0), 0.3); n, l = nt(cm); p = n['Principled BSDF']; t = n.new('ShaderNodeTexImage'); t.image = im
    l.new(t.outputs['Color'], p.inputs['Base Color']); l.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.9; l.new(t.outputs['Alpha'], p.inputs['Alpha'])
    hgt = [0.85, 0.66, 0.66][k]; CHIPS.append(quad(f'chipq{k}', hgt * asp, hgt, cm))
D3 = text_obj('3D', '3D', 2.1, 0.7, CHROME, bevel=0.05)
def orbit_pos(f, f_in, r, z, w, a0, from_dir):
    t = (f - f_in) / FPS; a = a0 + w * t; tgt = Vector((r * math.sin(a), -r * math.cos(a), z)); u = eout(t / 0.45, 3)
    return Vector(from_dir).lerp(tgt, u) if t < 0.45 else tgt
CAMH = lambda f: orbit(lerp(-48, -12, ease((f - 566) / 100)), lerp(15.5, 13.5, (f - 566) / 100), lerp(2.0, 3.0, (f - 566) / 100))
def face_cam(pos, f):
    c = CAMH(f); d = (c - pos); return (0, 0, math.atan2(d.x, -d.y))
FMOT = fr(ws(60)); MOTZ = 3.7
anim(MOT, 566, 666, lambda f: dict(loc=orbit_pos(f, FMOT, 4.7, MOTZ, 0.45, -0.9, (-14, -6, 6)) if f >= FMOT - 1 else (-30, 0, 0), rot=face_cam(orbit_pos(f, FMOT, 4.7, MOTZ, 0.45, -0.9, (-14, -6, 6)), f)))
visible(MOT, [(FMOT, 666)])
FCAP = fr(ws(63))
for k, q in enumerate(CHIPS):
    fi = FCAP + 2 * k; r_, z_, a0 = [(4.6, 2.2, -0.45), (5.0, 3.4, 0.7), (4.4, 1.2, 1.5)][k]
    anim(q, 566, 666, lambda f, fi=fi, r_=r_, z_=z_, a0=a0, k=k: dict(loc=orbit_pos(f, fi, r_, z_, -0.5, a0, (14 - 4 * k, -8, 1 + k)) if f >= fi - 1 else (30, 0, 0),
                                                                   rot=face_cam(orbit_pos(f, fi, r_, z_, -0.5, a0, (14, -8, 1)), f)))
    visible(q, [(fi, 666)])
F3D = fr(ws(66)) + 1
anim(D3, 566, 666, lambda f: dict(loc=vlerp((0, -9.5, 7.5), (0.0, -5.2, 0.0), ein((f - F3D + 5) / 5, 2)) if f < F3D else Vector((0, -5.2, 0)),
                                   rot=(0, 0, math.radians(-25) + 0.35 * (f - F3D) / FPS), scale=1 - 0.07 * math.exp(-max(0, f - F3D) / 2.5) if f >= F3D else 1))
visible(D3, [(F3D - 5, 666)])
energy(SETK, [(565, 0), (566, 1200), (665, 1200), (666, 0)])
camera('camH', *SH['H'], lambda f: (CAMH(f) + shake(f, F3D, 0.06, 7), (0, 0, 2.6), 30), fstop=3.2)
# ---------------- I/J: seven day-slabs; tiles drop into days; then the tiles shoot upward as light trails
DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']; DRIG = []
for k, dn in enumerate(DAYS):
    rig = empty(f'day{k}'); x = (k - 3) * 1.95; b = box(f'dayb{k}', 1.75, 0.18, 2.6, BEZEL, (0, 0, 1.3)); b.parent = rig
    im = img(TX + f'day_{dn}.png'); lm = principled(f'dayl{k}', (1, 1, 1), 0.4); n, l = nt(lm); p = n['Principled BSDF']; t = n.new('ShaderNodeTexImage'); t.image = im
    l.new(t.outputs['Alpha'], p.inputs['Alpha']); p.inputs['Emission Color'].default_value = (1, 1, 1, 1); l.new(t.outputs['Alpha'], p.inputs['Emission Strength'])
    lab = quad(f'daylab{k}', 1.3, 0.51, lm); lab.parent = rig; lab.location = (0, -0.1, 2.2)
    rise = 666 + 2 * k
    anim(rig, 666, 793, lambda f, x=x, rise=rise: dict(loc=(x, -5.0, -2.8 * (1 - eout((f - rise) / 9, 3)))))
    for o_ in (b, lab): visible(o_, [SH['IJ']])
    DRIG.append(rig)
TILES = []
tile_plan = [(0, fr(ws(69))), (2, fr(ws(70))), (4, fr(ws(71))), (1, fr(ws(72))), (5, fr(ws(73))), (3, fr(ws(74)))]
tclips = [('il', 40), ('re', 10), ('iv', 30), ('lw', 0), ('rv', 40), ('le', 20)]
LAUNCH = fr(ws(79)) - 6
for j, (dk_, hit) in enumerate(tile_plan):
    c, off = tclips[j]; m = screen_mat(f'tilem{j}', c, 670, off, cyclic=True, strength=2.2); q = quad(f'tile{j}', 1.5, 0.84 if c not in ('iv', 'rv', 'le') else 1.6, m)
    x = (dk_ - 3) * 1.95; z1 = 1.15
    tr_m = emis(f'trail{j}', (1.0, 0.85, 0.35), 0.0); trail = box(f'trail{j}', 0.08, 0.02, 1.0, tr_m)
    def fn(f, hit=hit, x=x, z1=z1, j=j):
        if f < hit: return dict(loc=(x, -5.12, z1 + 6.0 * (1 - ein((f - hit + 5) / 5, 2))))
        if f < LAUNCH + j: return dict(loc=(x, -5.12, z1))
        t = (f - LAUNCH - j) / FPS; return dict(loc=(x, -5.12, z1 + 0.5 * 75 * t * t))
    anim(q, 666, 793, fn)
    def tfn(f, hit=hit, x=x, z1=z1, j=j):
        t = max(0, (f - LAUNCH - j) / FPS); top = z1 + 0.5 * 75 * t * t; ln = max(0.01, top - z1); return dict(loc=(x, -5.13, z1 + ln / 2 - 0.42), scale=(1, 1, ln))
    anim(trail, 666, 793, tfn)
    es = tr_m.node_tree.nodes['Emission'].inputs['Strength']
    for f, v in [(LAUNCH + j - 1, 0), (LAUNCH + j + 1, 40), (792, 25)]: es.default_value = v; es.keyframe_insert('default_value', frame=f)
    visible(q, [(hit - 5, 793)]); visible(trail, [(LAUNCH + j, 793)]); TILES.append(q)
energy(SETK, [(665, 0), (666, 1700), (792, 1700), (793, 0)])
def camIJ(f):
    u = ease((f - LAUNCH + 4) / 30)
    return (Vector((lerp(-1.0, 0.8, (f - 666) / 127), lerp(-18.0, -16.5, (f - 666) / 127), lerp(2.0, 1.3, u))), Vector((0, -5.0, lerp(1.6, 9.5, u))), lerp(28, 24, u))
camera('camIJ', *SH['IJ'], camIJ, fstop=3.2)
# ---------------- K1: the raw clip slides into the monolith
RAWM = screen_mat('rawp', 'ir', 790, 0, strength=1.6); RAWP = quad('rawp', 3.2, 1.8, RAWM); rb_ = box('rawb', 3.28, 0.06, 1.88, BEZEL, (0, 0.05, 0)); rb_.parent = RAWP
IN0 = fr(ws(84)) - 2; IN1 = fr(ws(86)) + 6
anim(RAWP, 793, 821, lambda f: dict(loc=vlerp((-7.5, -7.0, 2.6), (0.0, 2.2, 2.7), ein((f - IN0) / (IN1 - IN0), 1.6)), rot=(0, 0, math.radians(lerp(-38, 0, ease((f - IN0) / (IN1 - IN0)))))))
visible(RAWP, [SH['K1']]); visible(rb_, [SH['K1']])
camera('camK1', *SH['K1'], lambda f: (vlerp((7.5, -12.5, 1.6), (6.0, -11.0, 2.2), (f - 793) / 28) + shake(f, IN1 - 2, 0.07, 7), (-1.2, -2.0, 2.6), 30), fstop=2.6)
# ---------------- K2: a ring of 24 light-ticks sweeps around the floor ("First edit in 24 hours")
T0 = fr(ws(87)) + 2; T1 = fr(ws(91)) + 6
for k in range(24):
    a = 2 * math.pi * k / 24; tm = emis(f'tick{k}', (1.0, 0.93, 0.85), 0.0); tk = box(f'tick{k}', 0.14, 1.1, 0.04, tm, (6.3 * math.sin(a), -6.3 * math.cos(a), 0.02))
    tk.rotation_euler = (0, 0, -a); on = int(lerp(T0, T1, k / 23)); es = tm.node_tree.nodes['Emission'].inputs['Strength']
    for f, v in [(on - 1, 0), (on, 60 if k < 23 else 90), (on + 4, 14), (869, 14)]: es.default_value = v; es.keyframe_insert('default_value', frame=f)
    visible(tk, [SH['K2']])
camera('camK2', *SH['K2'], lambda f: (orbit(lerp(-30, -5, ease((f - 821) / 49)), 15.0, lerp(12.5, 11.0, (f - 821) / 49)), (0, -0.5, 1.2), 24), fstop=4.0)
# ---------------- K3: revision cards flick past like a deck; it ends on a chrome infinity
CARDS = []
FL0 = fr(ws(92))
for k in range(5):
    im = img(TX + f'v{k + 1}.png'); cm = principled(f'card{k}', (0, 0, 0), 0.25, coat=0.5); n, l = nt(cm); p = n['Principled BSDF']; t = n.new('ShaderNodeTexImage'); t.image = im
    l.new(t.outputs['Color'], p.inputs['Base Color']); l.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1.5
    q = quad(f'card{k}', 3.2, 1.8, cm); go = FL0 + 4 * k if k < 4 else 10 ** 6
    def fn(f, k=k, go=go):
        base_ = Vector((0, -8.0 + 0.07 * k, 2.4)); t = (f - go) / FPS
        if t < 0: return dict(loc=base_, rot=(0, 0, 0))
        return dict(loc=base_ + Vector((-9 * t - 20 * t * t, -2 * t, 6 * t + 10 * t * t)), rot=(-2.5 * t, 4.0 * t, 1.5 * t))
    anim(q, 870, 912, fn); visible(q, [(870, go + 14 if k < 4 else 912)]); CARDS.append(q)
INF0 = FL0 + 17
lem = [(1.25 * math.cos(t) / (1 + math.sin(t) ** 2), 1.25 * math.sin(t) * math.cos(t) / (1 + math.sin(t) ** 2)) for t in [2 * math.pi * k / 160 for k in range(160)]]
cu = bpy.data.curves.new('inf', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.14; cu.bevel_resolution = 6; sp = cu.splines.new('POLY'); sp.points.add(len(lem) - 1)
for k, (x, y) in enumerate(lem): sp.points[k].co = (x, 0.12 * math.sin(4 * math.pi * k / 160), y, 1)
sp.use_cyclic_u = True; INF = link(bpy.data.objects.new('infinity', cu)); cu.materials.append(CHROME)
anim(INF, 870, 912, lambda f: dict(loc=vlerp((0, -9.0, 9.0), (0, -10.4, 2.45), eout((f - INF0) / 6, 3)), rot=(0, 0, math.radians(30) * math.exp(-max(0, f - INF0) / 6)), scale=1.0 if f >= INF0 + 6 else 0.8))
visible(INF, [(INF0, 912)])
energy(SETK, [(869, 0), (870, 1600), (911, 1600), (912, 0)])
camera('camK3', *SH['K3'], lambda f: ((0.0, lerp(-16.5, -15.3, (f - 870) / 42), 2.5), (0, -8.5, 2.4), 45), fstop=2.6)
# ---------------- L: quiet. one beam on the mark, haze, slow push-in
energy(BEAM, [(911, 0), (912, 30000), (1043, 30000), (1044, 0)])
beam_strength([(0, 0), (911, 0), (912, 0.07), (1043, 0.07), (1044, 0.0)])
camera('camL', *SH['L'], lambda f: (vlerp((0.4, -18.0, 0.9), (0.15, -14.2, 1.4), ease((f - 912) / 53)), (0, 0, 3.3), 38), fstop=2.2)
# ---------------- M: "NO GOOD IDEA / SHOULD EVER / DIE" as huge 3D words; DIE shatters, the pieces fall in slow motion
NGI = text_obj('NGI', 'NO GOOD IDEA', 1.7, 0.4, WHITE); NGI.location = (0, -5.2, 5.0); SHE = text_obj('SHE', 'SHOULD EVER', 1.15, 0.35, WHITE); SHE.location = (0, -5.2, 3.55)
FN = fr(ws(100)); FS = fr(ws(103)); FD = fr(ws(105)); SHAT = FD + 4
anim(NGI, 965, 1044, lambda f: dict(loc=(0, -5.2, 5.0 + 2.5 * (1 - eout((f - FN) / 6)))))
anim(SHE, 965, 1044, lambda f: dict(loc=(0, -5.2, 3.55 + 2.0 * (1 - eout((f - FS) / 6)))))
visible(NGI, [(FN, 1044)]); visible(SHE, [(FS, 1044)])
die = text_mesh('DIE', 3.1, 0.8, 0.04); die.materials.append(LAC); die.materials.append(CORE)
def fracture(me, n_pieces, seed):
    """procedural cell fracture: recursively bisect the largest piece with random planes through its centre, caps filled (material 1)"""
    rng = random.Random(seed); bm0 = bmesh.new(); bm0.from_mesh(me); pieces = [bm0]
    while len(pieces) < n_pieces:
        pieces.sort(key=lambda b: -len(b.verts)); b = pieces.pop(0); c = sum((v.co for v in b.verts), Vector()) / max(1, len(b.verts))
        nrm_ = Vector((rng.uniform(-1, 1), rng.uniform(-.4, .4), rng.uniform(-1, 1))).normalized(); c = c + Vector((rng.uniform(-.15, .15), 0, rng.uniform(-.15, .15)))
        res = []
        for keep_outer in (True, False):
            b2 = b.copy(); g = b2.verts[:] + b2.edges[:] + b2.faces[:]
            r_ = bmesh.ops.bisect_plane(b2, geom=g, plane_co=c, plane_no=nrm_, clear_inner=keep_outer, clear_outer=not keep_outer)
            edges = [e for e in b2.edges if e.is_boundary]
            if edges:
                nf = bmesh.ops.holes_fill(b2, edges=edges, sides=0)['faces']
                for fc in nf: fc.material_index = 1
            if len(b2.verts) > 3: res.append(b2)
            else: b2.free()
        if len(res) == 2: pieces += res; b.free()
        else:
            for x in res: x.free()
            pieces.append(b)
            if rng.random() < 0.05: break
    out = []
    for b in pieces:
        c = sum((v.co for v in b.verts), Vector()) / len(b.verts); bmesh.ops.translate(b, vec=-c, verts=b.verts); m2 = bpy.data.meshes.new('shard'); b.to_mesh(m2); b.free()
        for mt in me.materials: m2.materials.append(mt)
        out.append((m2, c))
    return out
SHARDS = []
DIEPOS = Vector((0, -6.6, 0.05))
for k, (pm_, c) in enumerate(split_parts(die)):
    for j, (sm, sc_) in enumerate(fracture(pm_, 6, 50 + k)):
        o = link(bpy.data.objects.new(f'shard{k}_{j}', sm)); smooth(o, 0.5); o.location = DIEPOS + c + sc_; SHARDS.append(o)
def die_setup(cp, sc):
    for o in SHARDS:
        rb = cp[o.name].rigid_body; rb.collision_shape = 'CONVEX_HULL'; rb.mass = 20; rb.friction = 0.6; rb.restitution = 0.25; rb.collision_margin = 0.005
        li = 1 + SHARDS.index(o) % 19; rb.collision_collections = [i == li for i in range(20)]
        rb.kinematic = True; rb.keyframe_insert('kinematic', frame=SHAT - 30); rb.keyframe_insert('kinematic', frame=SHAT + 1); rb.kinematic = False; rb.keyframe_insert('kinematic', frame=SHAT + 2)
        c = cp[o.name]; p0 = c.location.copy(); d = (p0 - Vector((0, -6.6, 1.6))); d.y = -abs(d.y) - 0.6; d = d.normalized() * random.uniform(0.10, 0.22)
        c.location = p0; c.keyframe_insert('location', frame=SHAT); c.location = p0 + d + Vector((0, 0, 0.04)); c.keyframe_insert('location', frame=SHAT + 1)
        c.rotation_euler = (0, 0, 0); c.keyframe_insert('rotation_euler', frame=SHAT); c.rotation_euler = (random.uniform(-.08, .08), random.uniform(-.08, .08), random.uniform(-.08, .08)); c.keyframe_insert('rotation_euler', frame=SHAT + 1)
rec = rigid_sim(SHARDS, SHAT - 30, SHAT + 60, die_setup, substeps=30)
SLOW = 0.30
def die_t(f): return float(f) if f <= SHAT else SHAT + (f - SHAT) * SLOW
for o in SHARDS:
    bake_rec(o, rec[o.name], SHAT - 30, range(FD - 3, 1046), die_t); visible(o, [(FD - 1, 1044)])
# DIE slams in from above as one piece (all shards together) before it breaks
for o in SHARDS:
    fc = [fc_ for fc_ in o.animation_data.action.fcurves if fc_.data_path == 'location' and fc_.array_index == 2][0]
    for kp in fc.keyframe_points:
        if kp.co.x < FD + 2: kp.co.y += 5.0 * (1 - ein((kp.co.x - FD + 3) / 5, 2))
    fc.update()
energy(SETK, [(964, 0), (965, 1300), (1043, 1300), (1044, 0)])
camera('camM', *SH['M'], lambda f: (vlerp((0, -20.0, 2.2), (0, -18.0, 2.0), ease((f - 965) / 79)) + shake(f, FD + 1, 0.09, 6) + shake(f, SHAT + 3, 0.05, 4), (0, -4, 3.2), 30), fstop=4.0)
# ---------------- N: hero pull-back to the iconic wide; light sweep over the lacquer on the track's last hit
DROP_HIT = 1194   # the music track's last hit (39.79 s)
def camN(f):
    u = eout((f - 1044) / 70, 3); pos = vlerp((2.55, -3.0, 1.15), (0.0, -23.0, 1.25), u); tgt = vlerp((1.92, -0.4, 1.08), (0, 0, 3.15), eout((f - 1044) / 60, 2))
    dr = max(0, (f - 1114) / FPS); pos = pos + Vector((-0.06 * dr, 0.16 * dr, 0.015 * dr))
    return (pos, tgt, lerp(55, 33, eout((f - 1044) / 70, 2)))
camera('camN', *SH['N'], camN, fstop=2.8)
anim(SWEEP, 1150, 1240, lambda f: dict(loc=(lerp(-13, 13, ease((f - DROP_HIT + 6) / 28)), -7.5, 5.5)), pad=1)
energy(SWEEP, [(DROP_HIT - 7, 0), (DROP_HIT - 3, 9000), (DROP_HIT + 20, 9000), (DROP_HIT + 26, 0)])
# main lights per shot (cuts are hard: constant keys at the cut frames)
LIT = {  # shot: (key, rims, top, world)
    'A': (2200, 3400, 300, 0.3), 'B': (1500, 3000, 200, 0.25), 'C': (500, 900, 0, 0.15), 'D': (60, 500, 0, 0.06), 'E': (300, 1200, 0, 0.15), 'FG': (900, 2600, 150, 0.2),
    'H': (1800, 3400, 300, 0.35), 'IJ': (900, 2200, 150, 0.2), 'K1': (1500, 3000, 200, 0.25), 'K2': (400, 2400, 0, 0.12), 'K3': (300, 900, 0, 0.5), 'L': (0, 600, 0, 0.04), 'M': (500, 3000, 0, 0.12), 'N': (2200, 2500, 300, 0.3)}
for nm_, (f0, f1) in SH.items():
    k_, r_, t_, w_ = LIT[nm_]
    for ob, e in ((KEY, k_), (RIML, r_), (RIMR, r_), (TOP, t_)):
        for f in (f0, f1 - 1): ob.data.energy = e; ob.data.keyframe_insert('energy', frame=f)
    for f in (f0, f1 - 1): WORLD_BG.inputs['Strength'].default_value = w_; WORLD_BG.inputs['Strength'].keyframe_insert('default_value', frame=f)
# the music drops on "edit" (34.15 s, film frame 1024): the rims pump once
for ob in (RIML, RIMR):
    for f, e in ((1023, 3000), (1025, 7500), (1036, 3000)): ob.data.energy = e; ob.data.keyframe_insert('energy', frame=f)
# the final hold: lights come up slowly after the pull back
for ob, pts in ((KEY, [(1044, 1500), (1110, 2200)]),):
    for f, e in pts: ob.data.energy = e; ob.data.keyframe_insert('energy', frame=f)
# visibility of the haze cards: always; screens in N (behind, dim) were keyed above
# ------------------------------------------------------------------ render settings
eng = arg('--engine', 'CYCLES'); rx, ry = [int(x) for x in arg('--res', '1600x900').split('x')]
R_ = S.render; R_.resolution_x = rx; R_.resolution_y = ry; R_.resolution_percentage = 100; R_.use_motion_blur = True; R_.motion_blur_shutter = 0.5
R_.image_settings.file_format = 'JPEG'; R_.image_settings.quality = 95; R_.use_persistent_data = True; R_.threads_mode = 'FIXED'; R_.threads = int(arg('--threads', '4'))
S.view_settings.view_transform = 'AgX'
try: S.view_settings.look = 'AgX - Punchy'
except Exception: pass
S.view_settings.exposure = float(arg('--exposure', '0.0'))
if eng == 'CYCLES':
    R_.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = int(arg('--spp', '4')); c.use_adaptive_sampling = True; c.adaptive_threshold = 0.08
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 1; c.volume_bounces = 0; c.transparent_max_bounces = 6
    c.adaptive_min_samples = 0; c.adaptive_threshold = 0.08; c.denoising_prefilter = 'FAST'
    for m in bpy.data.materials:
        if m.name.startswith(('scr', 'feed', 'tile', 'dom', 'cine', 'slice', 'rawp', 'card', 'chip', 'dayl', 'haze', 'beam', 'shock', 'laser_glow', 'paper', 'softbox', 'dust')): m.cycles.emission_sampling = 'NONE'
    c.caustics_reflective = False; c.caustics_refractive = False; c.blur_glossy = 1.0; c.use_light_tree = False; c.sample_clamp_indirect = 6.0
    c.motion_blur_position = 'CENTER'
    try: c.use_auto_tile = False
    except Exception: pass
else:
    R_.engine = 'BLENDER_EEVEE_NEXT'; e = S.eevee; e.taa_render_samples = int(arg('--spp', '16'))
    for a, v in (('use_raytracing', True), ('ray_tracing_method', 'SCREEN'), ('use_shadows', True), ('use_gtao', True)):
        try: setattr(e, a, v)
        except Exception: pass
for ob in S.objects:
    if ob.type == 'MESH' and ob.name.startswith(('haze', 'beam_cone', 'shock_ring', 'laser_glow')): pass
os.makedirs(SHM, exist_ok=True)
out = arg('--out', SHM + 'scene.blend')
bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
print('BUILD OK', out, len(S.objects), 'objects', eng, rx, ry)
