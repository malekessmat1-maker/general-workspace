"""CG hero (c): the official TAKAI AUTO FILMS logo as a machined object (brushed
platinum + polished gold) in a black void, revealed by a travelling light sweep
over a black mirror floor. Its last frame is the plate for the end card.

blender -b -P cg_logo.py -- OUTDIR LOGO.json [frames spp pct]
"""
import bpy, json, math, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from cg_common import reset, N, area_light, camera, key_value, set_interp

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, LJ = argv[0], argv[1]
TEST = len(argv) > 2
sc = reset()
sc.frame_start, sc.frame_end = 1, 135
data = json.load(open(LJ))
W, H = data['w'], data['h']
SCALE = 2.0 / W  # logo 2 units wide


def metal(name, col, rough, aniso):
    m = bpy.data.materials.new(name)
    g = N(m)
    tc = g.n('ShaderNodeTexCoord')
    mp = g.n('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (6.0, 900.0, 900.0)  # brushed along X
    g.link(tc.outputs['Object'], mp.inputs['Vector'])
    nz = g.n('ShaderNodeTexNoise', Scale=1.0, Detail=6.0)
    g.link(mp.outputs[0], nz.inputs['Vector'])
    rr = g.n('ShaderNodeMapRange', **{'To Min': rough * 0.6, 'To Max': rough * 1.5})
    g.link(nz.outputs['Fac'], rr.inputs['Value'])
    bp = g.n('ShaderNodeBump', Strength=0.05, Distance=0.0005)
    g.link(nz.outputs['Fac'], bp.inputs['Height'])
    b = g.n('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = col
    b.inputs['Metallic'].default_value = 1.0
    g.link(rr.outputs[0], b.inputs['Roughness'])
    g.link(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Anisotropic'].default_value = aniso
    o = g.n('ShaderNodeOutputMaterial')
    g.link(b.outputs[0], o.inputs[0])
    return m


mats = {
    'white': metal('Platinum', (0.78, 0.79, 0.82, 1), 0.22, 0.8),
    'gold': metal('Gold', (1.0, 0.62, 0.24, 1), 0.14, 0.5),
}
logo_objs = []
for name, polys in data['groups'].items():
    cu = bpy.data.curves.new('Logo_' + name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = 0.035
    cu.bevel_depth = 0.006
    cu.bevel_resolution = 3
    for poly in polys:
        sp = cu.splines.new('POLY')
        sp.points.add(len(poly) - 1)
        for i, (x, y) in enumerate(poly):
            sp.points[i].co = ((x - W / 2) * SCALE, (H / 2 - y) * SCALE, 0, 1)
        sp.use_cyclic_u = True
    ob = bpy.data.objects.new('Logo_' + name, cu)
    sc.collection.objects.link(ob)
    ob.data.materials.append(mats[name])
    ob.rotation_euler = (math.pi / 2, 0, 0)  # stand upright, facing -Y
    ob.location = (0, 0, H / 2 * SCALE + 0.02)
    logo_objs.append(ob)
logo_h = H * SCALE

# black mirror floor
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
floor = bpy.context.active_object
fm = bpy.data.materials.new('Floor')
g = N(fm)
nz = g.n('ShaderNodeTexNoise', Scale=6.0, Detail=4.0)
rr = g.n('ShaderNodeMapRange', **{'To Min': 0.04, 'To Max': 0.11})
g.link(nz.outputs['Fac'], rr.inputs['Value'])
b = g.n('ShaderNodeBsdfPrincipled')
b.inputs['Base Color'].default_value = (0.002, 0.0022, 0.003, 1)
g.link(rr.outputs[0], b.inputs['Roughness'])
b.inputs['Specular IOR Level'].default_value = 0.6
o = g.n('ShaderNodeOutputMaterial')
g.link(b.outputs[0], o.inputs[0])
floor.data.materials.append(fm)

# world: faint navy so the void is not dead
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.006, 0.012, 1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.0

# travelling sweep: a tall thin softbox crossing in front of the logo
sweep = area_light('Sweep', (-4.0, -3.0, 1.2), (0, 0, 0.3), 0.12, 4.0, 0.0, (1.0, 0.95, 0.88))
for f, x, e in ((1, -5.0, 0), (24, -4.2, 0), (34, -3.0, 900), (88, 3.2, 900), (100, 4.2, 0), (135, 5, 0)):
    sweep.location.x = x
    sweep.data.energy = e
    sweep.keyframe_insert('location', frame=f)
    sweep.data.keyframe_insert('energy', frame=f)
# rims from behind: ignite the bevels first
rimL = area_light('RimL', (-2.2, 2.2, 2.2), (0, 0, 0.3), 1.5, 0.15, 0.0, (1.0, 0.82, 0.55))
rimR = area_light('RimR', (2.2, 2.2, 1.6), (0, 0, 0.3), 1.5, 0.15, 0.0, (0.65, 0.78, 1.0))
for L, e in ((rimL, 260), (rimR, 200)):
    for f, v in ((1, 0), (6, 0), (30, e), (135, e)):
        L.data.energy = v
        L.data.keyframe_insert('energy', frame=f)
# settled key: big soft top/front for the end card
key = area_light('Key', (-1.5, -3.0, 3.4), (0, 0, 0.3), 1.2, 3.0, 0.0, (1.0, 0.96, 0.92))
for f, v in ((1, 0), (70, 0), (120, 90), (135, 90)):
    key.data.energy = v
    key.data.keyframe_insert('energy', frame=f)
# face fill: low soft band in front, reflected as a gradient in the faces (logo only)
fill = area_light('FaceFill', (0.0, -2.6, 0.03), (0, 0, 0.45), 5.0, 0.35, 0.0, (1.0, 0.95, 0.9))
for f, v in ((1, 0), (78, 0), (125, float(os.environ.get('FILL', 35))), (135, float(os.environ.get('FILL', 35)))):
    fill.data.energy = v
    fill.data.keyframe_insert('energy', frame=f)
# rims and sweep light only the logo (no hot spots on the mirror floor)
lc = bpy.data.collections.new('LogoOnly')
for ob in logo_objs:
    lc.objects.link(ob)
for L in (rimL, rimR, sweep, fill):
    L.light_linking.receiver_collection = lc
    L.light_linking.blocker_collection = lc
# a low gold kicker grazing the floor
# (no front kicker: it flattened the metal faces)

tgt = Vector((0, 0, logo_h / 2 + 0.02))
cam = camera((-1.1, -4.6, 0.25), tgt, lens=60, fstop=5.6, focus=tuple(tgt))
cam.data.dof.use_dof = True
fe = bpy.data.objects.new('Focus', None); sc.collection.objects.link(fe)
fe.location = tgt
cam.data.dof.focus_object = fe
# end framing: logo in the upper-middle third, leaving room for the tagline
endloc = Vector((0.0, -6.0, 0.62))
endaim = Vector((0, 0, -0.14))
trk = bpy.data.objects.new('Aim', None); sc.collection.objects.link(trk)
con = cam.constraints.new('TRACK_TO'); con.target = trk; con.track_axis = 'TRACK_NEGATIVE_Z'; con.up_axis = 'UP_Y'
for f, loc, aim in ((1, Vector((-1.4, -4.4, 0.10)), Vector((0.2, 0, 0.12))), (135, endloc, endaim)):
    cam.location = loc; trk.location = aim
    cam.keyframe_insert('location', frame=f); trk.keyframe_insert('location', frame=f)
for ob in (cam, trk):
    ad = ob.animation_data
    for fc in ad.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.easing = 'EASE_OUT'

sc.render.filepath = os.path.join(OUT, 'f_')
if TEST:
    sc.cycles.samples = int(argv[3]) if len(argv) > 3 else 16
    sc.render.resolution_percentage = int(argv[4]) if len(argv) > 4 else 25
    for fr in [int(x) for x in argv[2].split(',')]:
        sc.frame_set(fr)
        sc.render.filepath = os.path.join(OUT, 'test_%03d.png' % fr)
        bpy.ops.render.render(write_still=True)
else:
    sc.cycles.samples = min(int(os.environ.get('SPP', 16)), 16)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'logo.blend'))
    sc.render.resolution_percentage = int(os.environ.get('PCT', 100))
    sc.frame_step = int(os.environ.get('STEP', 1))
    if os.environ.get('TMAP'):   # native slow motion: remap time so no frames are blended later
        sc.render.frame_map_old, sc.render.frame_map_new = 100, int(os.environ['TMAP'])
    sc.frame_start, sc.frame_end = int(os.environ.get('F0', sc.frame_start)), int(os.environ.get('F1', sc.frame_end))
    bpy.ops.render.render(animation=True)
