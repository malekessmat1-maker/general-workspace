"""CG hero (a): stone strikes a clear-coated panel; the invisible TAKAI film reveals
itself with a gold hex ripple; the stone shatters, the paint stays perfect.

blender -b -P cg_impact.py -- OUTDIR [test]
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(__file__))
from cg_common import reset, N, area_light, camera, key_value, set_interp

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/impact'
TEST = len(argv) > 1 and argv[1] != 'full'
random.seed(7)

sc = reset()
sc.frame_start, sc.frame_end = 1, 120
IMPACT = 44
P0 = Vector((0.0, 0.0, 0.0))

# ---------------- panel: a crowned fender section ----------------
def panel_z(x, y):
    return -0.55 * x * x - 0.9 * y * y

bm = bmesh.new()
R = 260
verts = []
for j in range(R + 1):
    row = []
    for i in range(R + 1):
        x = -0.45 + 0.9 * i / R
        y = -0.35 + 0.7 * j / R
        row.append(bm.verts.new((x, y, panel_z(x, y))))
    verts.append(row)
for j in range(R):
    for i in range(R):
        bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
me = bpy.data.meshes.new('Panel')
bm.to_mesh(me)
for p in me.polygons:
    p.use_smooth = True
panel = bpy.data.objects.new('Panel', me)
sc.collection.objects.link(panel)

# ---------------- paint + invisible film shader ----------------
mat = bpy.data.materials.new('PaintFilm')
g = N(mat)
geo = g.n('ShaderNodeNewGeometry')
imp = g.n('ShaderNodeCombineXYZ', X=P0.x, Y=P0.y, Z=P0.z)
dist = g.n('ShaderNodeVectorMath', _operation='DISTANCE')
g.link(geo.outputs['Position'], dist.inputs[0]); g.link(imp.outputs[0], dist.inputs[1])
d = dist.outputs['Value']
rad = g.n('ShaderNodeValue'); rad.label = 'radius'
amp = g.n('ShaderNodeValue'); amp.label = 'amp'
flash = g.n('ShaderNodeValue'); flash.label = 'flash'
# ring band  exp(-((d-R)/w)^2)
dr = g.math('SUBTRACT', d, rad)
dw = g.math('DIVIDE', dr, float(os.environ.get('BANDW', 0.006)))
d2 = g.math('MULTIPLY', dw, dw)
nb = g.math('MULTIPLY', d2, -1.0)
band = g.math('EXPONENT', nb)
# trailing wake inside the ring (soft glow that lags behind the front)
inside = g.math('LESS_THAN', d, rad)
wk = g.math('DIVIDE', dr, 0.06)
wk2 = g.math('MULTIPLY', wk, wk)
wk3 = g.math('MULTIPLY', wk2, -1.0)
wake = g.math('EXPONENT', wk3)
wake = g.math('MULTIPLY', wake, inside)
wake = g.math('MULTIPLY', wake, float(os.environ.get('WAKE', 0.008)))
# hexagonal cell structure of the film (only shows inside the energy band)
HS = 420.0  # cells per metre
sep = g.n('ShaderNodeSeparateXYZ'); g.link(geo.outputs['Position'], sep.inputs[0])
px = g.math('MULTIPLY', sep.outputs[0], HS); py = g.math('MULTIPLY', sep.outputs[1], HS)
SQ = 1.7320508
def lattice(ox, oy):
    ax = g.math('ADD', px, ox); ay = g.math('ADD', py, oy)
    mx = g.math('FLOORED_MODULO', ax, 1.0); my = g.math('FLOORED_MODULO', ay, SQ)
    lx = g.math('SUBTRACT', mx, 0.5); ly = g.math('SUBTRACT', my, SQ / 2)
    l2 = g.math('ADD', g.math('MULTIPLY', lx, lx), g.math('MULTIPLY', ly, ly))
    return lx, ly, l2
ax_, ay_, al = lattice(0.0, 0.0)
bx_, by_, bl = lattice(0.5, SQ / 2)
useb = g.math('LESS_THAN', bl, al)
def mix(a, b):
    return g.math('ADD', g.math('MULTIPLY', a, g.math('SUBTRACT', 1.0, useb)), g.math('MULTIPLY', b, useb))
hx = g.math('ABSOLUTE', mix(ax_, bx_)); hy = g.math('ABSOLUTE', mix(ay_, by_))
hd = g.math('MAXIMUM', g.math('ADD', g.math('MULTIPLY', hx, 0.5), g.math('MULTIPLY', hy, SQ / 2)), hx)
edgedist = g.math('SUBTRACT', 0.5, hd)
edge = g.math('LESS_THAN', edgedist, 0.045)
edge_s = g.math('MULTIPLY', edge, 1.0)
edge_s = g.math('ADD', edge_s, 0.12)
edge_raw = g.math('MULTIPLY', edge, 1.0)
hexamp = g.n('ShaderNodeValue'); hexamp.label = 'hexamp'
edge_f = g.math('MULTIPLY', edge_raw, hexamp)
lum = g.math('ADD', g.math('MULTIPLY', band, g.math('ADD', g.math('MULTIPLY', edge_f, 1.2), 0.55)),
             g.math('MULTIPLY', wake, g.math('ADD', g.math('MULTIPLY', edge_f, 1.0), 0.12)))
lum = g.math('MULTIPLY', lum, amp)
# impact core flash
cf = g.math('DIVIDE', d, 0.0025)
cf = g.math('MULTIPLY', cf, -1.0)
cf = g.math('EXPONENT', cf)
cf = g.math('MULTIPLY', cf, flash)
lum = g.math('ADD', lum, cf)
emis_strength = g.math('MULTIPLY', lum, float(os.environ.get('EMIS', 3)))
# film refraction: bump the coat normal with the ring
hgt = g.math('ADD', band, wake)
hgt = g.math('MULTIPLY', hgt, amp)
bump = g.n('ShaderNodeBump', Strength=float(os.environ.get('BUMP', 0.25)), Distance=0.002)
g.link(hgt.outputs[0], bump.inputs['Height'])
# metallic flake on the base
fl = g.n('ShaderNodeTexVoronoi', Scale=3200.0)
g.link(geo.outputs['Position'], fl.inputs['Vector'])
fj = g.n('ShaderNodeVectorMath', _operation='SUBTRACT'); g.link(fl.outputs['Color'], fj.inputs[0]); fj.inputs[1].default_value = (0.5, 0.5, 0.5)
fs = g.n('ShaderNodeVectorMath', _operation='SCALE'); g.link(fj.outputs[0], fs.inputs[0]); fs.inputs['Scale'].default_value = float(os.environ.get('FLAKE', 0.45))
fa = g.n('ShaderNodeVectorMath', _operation='ADD'); g.link(geo.outputs['Normal'], fa.inputs[0]); g.link(fs.outputs[0], fa.inputs[1])
flb = g.n('ShaderNodeVectorMath', _operation='NORMALIZE'); g.link(fa.outputs[0], flb.inputs[0])
bsdf = g.n('ShaderNodeBsdfPrincipled')
bsdf.inputs['Base Color'].default_value = (0.13, 0.004, 0.009, 1)
bsdf.inputs['Metallic'].default_value = float(os.environ.get('MET', 0.85))
bsdf.inputs['Specular Tint'].default_value = (0.5, 0.05, 0.06, 1)
bsdf.inputs['Specular IOR Level'].default_value = float(os.environ.get('SPEC', 0.5))
bsdf.inputs['Roughness'].default_value = 0.34
bsdf.inputs['Coat Weight'].default_value = 1.0
bsdf.inputs['Coat Roughness'].default_value = 0.012
bsdf.inputs['Coat IOR'].default_value = 1.52
bsdf.inputs['Emission Color'].default_value = (1.0, 0.42, 0.07, 1)
g.link(emis_strength.outputs[0], bsdf.inputs['Emission Strength'])
g.link(bump.outputs[0], bsdf.inputs['Coat Normal'])
g.link(flb.outputs[0], bsdf.inputs['Normal'])
out = g.n('ShaderNodeOutputMaterial')
g.link(bsdf.outputs[0], out.inputs[0])
panel.data.materials.append(mat)

E = IMPACT
RS = float(os.environ.get('RSCALE', 0.55))
key_value(rad, [(1, 0.0), (E, 0.0), (E + 18, 0.11 * RS), (E + 50, 0.26 * RS), (E + 94, 0.42 * RS)])
key_value(amp, [(1, 0.0), (E - 1, 0.0), (E, 0.6), (E + 6, 0.25), (E + 16, 0.04), (E + 24, 0.0)])   # v6b: thin, brief shimmer
key_value(hexamp, [(1, 0.0), (E - 1, 0.0), (E, 0.5), (E + 3, 0.3), (E + 7, 0.0)])
key_value(flash, [(1, 0.0), (E - 1, 0.0), (E, 2.0), (E + 6, 0.4), (E + 30, 0.0)])

# ---------------- stone ----------------
rock = bpy.data.materials.new('Rock')
r = N(rock)
rtc = r.n('ShaderNodeTexCoord')
rn = r.n('ShaderNodeTexNoise', Scale=260.0, Detail=10.0, Roughness=0.62)
r.link(rtc.outputs['Object'], rn.inputs['Vector'])
rn2 = r.n('ShaderNodeTexNoise', Scale=2400.0, Detail=6.0)
r.link(rtc.outputs['Object'], rn2.inputs['Vector'])
rv = r.n('ShaderNodeTexVoronoi', Scale=700.0, _feature='DISTANCE_TO_EDGE')
r.link(rtc.outputs['Object'], rv.inputs['Vector'])
rc = r.n('ShaderNodeValToRGB')
r.link(rn.outputs['Fac'], rc.inputs['Fac'])
rc.color_ramp.elements[0].position = 0.35
rc.color_ramp.elements[1].position = 0.7
rc.color_ramp.elements[0].color = (0.03, 0.027, 0.023, 1)
rc.color_ramp.elements[1].color = (0.19, 0.17, 0.14, 1)
dust = r.n('ShaderNodeMix', _data_type='RGBA', _blend_type='SCREEN')
r.link(rc.outputs[0], dust.inputs['A']); dust.inputs['B'].default_value = (0.12, 0.11, 0.09, 1)
r.link(rn2.outputs['Fac'], dust.inputs['Factor'])
hsum = r.math('ADD', r.math('MULTIPLY', rn2.outputs['Fac'], 0.6), r.math('MULTIPLY', rv.outputs['Distance'], 2.0))
rb = r.n('ShaderNodeBump', Strength=0.9, Distance=0.00008)
r.link(hsum.outputs[0], rb.inputs['Height'])
rp = r.n('ShaderNodeBsdfPrincipled', Roughness=0.88)
r.link(dust.outputs['Result'], rp.inputs['Base Color'])
r.link(rb.outputs[0], rp.inputs['Normal'])
ro = r.n('ShaderNodeOutputMaterial')
r.link(rp.outputs[0], ro.inputs[0])


def jagged(name, radius, subdiv, seed, rough=0.45):
    """A real-looking stone: convex hull of a random point cloud (sharp fracture facets), lightly subdivided and
    displaced with fractal noise so the faces are chipped but stay planar-ish; flat shaded so the facet edges read."""
    rng = random.Random(seed * 7919 + 13)
    npts = 14 + 4 * subdiv
    sx, sy, sz = rng.uniform(0.75, 1.3), rng.uniform(0.7, 1.15), rng.uniform(0.55, 0.95)
    bm = bmesh.new()
    for _ in range(npts):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        rr = radius * rng.uniform(0.6, 1.0)
        bm.verts.new(Vector((d.x * sx, d.y * sy, d.z * sz)) * rr)
    bmesh.ops.convex_hull(bm, input=bm.verts[:])
    cuts = 2 if subdiv >= 4 else 1
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    off = Vector((seed * 3.1, seed * 1.7, seed * 0.3))
    for v in bm.verts:
        q = v.co / radius
        n2 = noise.fractal(q * 3.0 + off, 0.6, 2.2, 5)
        rg = 1.0 - abs(noise.noise(q * 5.0 + off * 2))
        v.co = v.co * (1.0 + rough * (0.07 * n2 + 0.05 * (rg - 0.5)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    for pg in me.polygons:
        pg.use_smooth = False
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    ob.data.materials.append(rock)
    return ob


stone = jagged('Stone', 0.011, 9, 1, 0.9)
start = Vector((-0.075, 0.11, 0.07))
hit = P0 + Vector((0, 0, 0.009))
for f in range(1, E + 1):
    t = (f - 1) / (E - 1)
    stone.location = start.lerp(hit, t)
    stone.rotation_euler = (0.9 * t * 2, 0.4 + 1.3 * t, 0.2 + 0.8 * t)
    stone.keyframe_insert('location', frame=f)
    stone.keyframe_insert('rotation_euler', frame=f)
stone.hide_render = False
stone.keyframe_insert('hide_render', frame=E)
stone.hide_render = True
stone.keyframe_insert('hide_render', frame=E + 1)

# shards: big chunks + grit, ballistic in slow motion
vin = (hit - start).normalized()
refl = Vector((vin.x * 1.4, vin.y * 0.35, -vin.z)).normalized()
shards = []
for k in range(150):
    big = k < 7
    rr = random.uniform(0.0035, 0.006) if big else random.uniform(0.0004, 0.0018)
    ob = jagged('Shard%d' % k, rr, 4 if big else 1, k + 10, 0.9)
    dirv = (refl + Vector((random.gauss(0, 0.55), random.gauss(0, 0.55), abs(random.gauss(0.3, 0.4))))).normalized()
    speed = random.uniform(0.0006, 0.0012) if big else random.uniform(0.0009, 0.0028)
    spin = Vector((random.uniform(-0.25, 0.25) for _ in range(3)))
    p = hit + Vector((random.gauss(0, 0.003), random.gauss(0, 0.003), random.uniform(0, 0.004)))
    vel = dirv * speed
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=E)
    ob.hide_render = False
    ob.keyframe_insert('hide_render', frame=E + 1)
    for f in range(E, 126, 5):
        tt = f - E
        # ease: fast burst that decays (super slow-mo feel), light gravity
        s = (1 - math.exp(-tt / 30.0)) * 30.0
        pos = p + vel * s + Vector((0, 0, -0.0000015 * tt * tt))
        ob.location = pos
        ob.rotation_euler = spin * tt
        ob.keyframe_insert('location', frame=f)
        ob.keyframe_insert('rotation_euler', frame=f)
    shards.append(ob)

# gold sparks: tiny emissive specks thrown off the film
spark = bpy.data.materials.new('Spark')
sp = N(spark)
se = sp.n('ShaderNodeEmission', Strength=25.0)
se.inputs['Color'].default_value = (1.0, 0.42, 0.06, 1)
so = sp.n('ShaderNodeOutputMaterial')
sp.link(se.outputs[0], so.inputs[0])
spark_amp = None
for k in range(34):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=random.uniform(0.0001, 0.00025))
    me = bpy.data.meshes.new('Sp%d' % k)
    bm.to_mesh(me)
    ob = bpy.data.objects.new('Sp%d' % k, me)
    sc.collection.objects.link(ob)
    ob.data.materials.append(spark)
    a = random.uniform(0, 2 * math.pi)
    el = random.uniform(0.1, 0.9)
    dirv = Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)))
    speed = random.uniform(0.002, 0.006)
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=E)
    ob.hide_render = False
    ob.keyframe_insert('hide_render', frame=E + 1)
    life = random.randint(25, 70)
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=E + life)
    for f in range(E, min(126, E + life + 1), 4):
        tt = f - E
        s = (1 - math.exp(-tt / 22.0)) * 22.0
        ob.location = P0 + dirv * speed * s + Vector((0, 0, 0.0005))
        sc_ = max(0.05, 1 - tt / life)
        ob.scale = (sc_, sc_, sc_)
        ob.keyframe_insert('location', frame=f)
        ob.keyframe_insert('scale', frame=f)

# ---------------- light: product-studio strips ----------------
L = dict(key=float(os.environ.get('KEY', 30)), top=float(os.environ.get('TOP', 3)), rim=float(os.environ.get('RIM', 25)))
def softbox(name, loc, target, w, h, strength, color):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc)
    ob = bpy.context.active_object; ob.name = name
    ob.scale = (w, h, 1)
    look_at_obj(ob, target)
    m = bpy.data.materials.new(name)
    q = N(m)
    tcn = q.n('ShaderNodeTexCoord')
    sp_ = q.n('ShaderNodeSeparateXYZ'); q.link(tcn.outputs['Generated'], sp_.inputs[0])
    # gaussian across the short axis, soft roll-off at the ends
    yy_ = q.math('DIVIDE', q.math('SUBTRACT', sp_.outputs[1], 0.5), 0.2)
    gy = q.math('EXPONENT', q.math('MULTIPLY', q.math('POWER', q.math('ABSOLUTE', q.math('MULTIPLY', yy_, 0.42)), 8.0), -1.0))
    xx_ = q.math('DIVIDE', q.math('SUBTRACT', sp_.outputs[0], 0.5), 0.45)
    gx = q.math('EXPONENT', q.math('MULTIPLY', q.math('POWER', q.math('ABSOLUTE', xx_), 12.0), -1.0))
    gg = q.math('MULTIPLY', q.math('MULTIPLY', gy, gx), strength)
    em = q.n('ShaderNodeEmission'); em.inputs['Color'].default_value = (*color, 1)
    q.link(gg.outputs[0], em.inputs['Strength'])
    oo = q.n('ShaderNodeOutputMaterial'); q.link(em.outputs[0], oo.inputs[0])
    ob.data.materials.append(m)
    ob.visible_camera = False
    ob.visible_shadow = False
    return ob


def look_at_obj(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = (-d).to_track_quat('Z', 'Y').to_euler()


softbox('KeyBox', (0.0, 0.75, 0.55), (0, 0.15, 0), 2.6, 0.045, float(os.environ.get('KB', 6.0)), (1.0, 0.97, 0.94))
softbox('KeyBox2', (0.0, 0.95, 0.30), (0, 0.15, 0), 2.6, 0.03, float(os.environ.get('KB2', 2.0)), (0.8, 0.88, 1.0))
area_light('Horizon', (0.0, 1.6, 0.25), (0, 0, 0), 3.0, 0.6, L['key'] * float(os.environ.get('HOR', 0.25)), (0.30, 0.42, 0.75))
area_light('SoftTop', (-0.30, 0.10, 0.65), (0, 0, 0), 0.8, 0.8, L['top'], (0.75, 0.85, 1.0))
area_light('Rim', (0.55, 0.20, 0.06), (0, 0, 0.0), 0.4, 0.05, L['rim'], (1.0, 0.78, 0.5))
area_light('Kick', (-0.5, -0.05, 0.05), (0, 0, 0.01), 0.5, 0.03, L['rim'] * 0.5, (0.6, 0.75, 1.0))

cam = camera((0.0, -0.30, 0.16), (0.0, 0.03, -0.005), lens=95, fstop=float(os.environ.get('FSTOP', 8)), focus=(0, 0, 0.004))
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.5
# slow creeping push-in, tiny settle
c0, c1 = Vector((0.03, -0.27, 0.15)), Vector((0.0, -0.215, 0.118))
for f in (1, 120):
    cam.location = c0.lerp(c1, (f - 1) / 119)
    cam.keyframe_insert('location', frame=f)
set_interp(cam, 'LINEAR')
fe = bpy.data.objects.new('Focus', None); sc.collection.objects.link(fe)
fe.location = P0 + Vector((0, 0, 0.008))
cam.data.dof.focus_object = fe

sc.render.filepath = os.path.join(OUT, 'f_')
if TEST:
    sc.cycles.samples = int(argv[2]) if len(argv) > 2 else 32
    frames = [int(x) for x in argv[1].split(',')]
    sc.render.resolution_percentage = int(argv[3]) if len(argv) > 3 else 50
    for fr in frames:
        sc.frame_set(fr)
        sc.render.filepath = os.path.join(OUT, 'test_%03d.png' % fr)
        bpy.ops.render.render(write_still=True)
else:
    sc.cycles.samples = int(os.environ.get('SPP', 20))
    sc.frame_start, sc.frame_end = int(os.environ.get('F0', 1)), int(os.environ.get('F1', 120))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'impact.blend'))
    sc.render.resolution_percentage = int(os.environ.get('PCT', 100))
    sc.frame_step = int(os.environ.get('STEP', 1))
    if os.environ.get('TMAP'):   # native slow motion: remap time so no frames are blended later
        sc.render.frame_map_old, sc.render.frame_map_new = 100, int(os.environ['TMAP'])
    bpy.ops.render.render(animation=True)
