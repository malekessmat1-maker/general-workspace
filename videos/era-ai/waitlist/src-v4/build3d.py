"""ERA waitlist v4 (from v3): the Blender hero shots, built from scratch headless (patterns from POWER-FIVE/explain/src/v5/build.py):
    blender -b --factory-startup -P build3d.py -- --shot hook --ar 16x9|9x16 | --shot lock --var A|B | --shot mark   [--spp N] [--scale 1.0]
-> WORK/blend/<shot>.blend (regenerated, never committed). Cycles CPU, RGBA with a transparent film, OIDN, motion blur.
Shots (frame numbers are FILM frames at 30 fps unless noted):
  hook  0..95   a glass + brushed-metal prompt slab with an Era-orange edge light; the prompt types on its glass (texture sequence from tex.py);
                Enter (1.62 s) cracks it (orange light leaks through the fracture seams), the drop (2.0 s) blows the shards toward camera.
                Rendered once per aspect (1920x1080 / 1080x1920) so the shards leave the frame cleanly in both cuts.
  lock  0..29 (local)  an orange-chrome padlock: the shackle snaps open on local frame 6 with sparks; two angle variants (A/B), 720x720.
  mark  1212..1530  seven glowing tool tiles fly in and slam together into the Era mark (three cream bars + one orange bar, the waitlist favicon
                geometry) on the 7/7 beat (41.033 s), camera push; then a slow hero turntable with light sweeps every ~2 s for the end card. 1080x1080.
v4 changes: 9:16 slab is taller (two-line prompt texture, tex/slab9), framed to >= 90 % of the frame width; the send button is true Era
orange #FF5A1F (emissive); shards fly about half as fast so they stay on screen longer; padlock body is pure Era orange (less gold);
the mark's cream bars are lit cream (emissive lift) instead of reading grey.
Fracture: procedural cell fracture by recursive random-plane bisection (fill caps = hot orange glass); shard motion is ballistic and keyed per frame,
so every frame renders deterministically and the render can resume anywhere."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, Quaternion
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d): return argv[argv.index(k) + 1] if k in argv else d
SHOT = arg('--shot', 'hook'); AR = arg('--ar', '16x9'); VAR = arg('--var', 'A'); SPP = int(arg('--spp', '8')); SCALE = float(arg('--scale', '1.0'))
WORK = '/home/user/tools/era-v4-work'; TEX = WORK + '/tex/'
HDRI = '/home/user/general-workspace/POWER-FIVE/explain/assets/v5/hdri/studio_small_03_2k.hdr'
FPS = 30; BEAT = 60 / 126.05; ALL = 2.0 + 82 * BEAT
fr = lambda t: t * FPS
random.seed({'hook': 7, 'lock': 11, 'mark': 23}[SHOT] + (VAR == 'B'))
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.fps = FPS; COL = S.collection
def link(ob): COL.objects.link(ob); return ob
def cl(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease(x): x = cl(x); return x * x * (3 - 2 * x)
def eout(x, p=3): x = cl(x); return 1 - (1 - x) ** p
def ein(x, p=3): x = cl(x); return x ** p
def eio(x): x = cl(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def lerp(a, b, x): return a + (b - a) * x
def vlerp(a, b, x): return Vector(a).lerp(Vector(b), x)
def spring(x, k=9.0, z=.35):   # 0 -> 1 with overshoot
    x = max(0.0, x); return 1 - math.exp(-z * k * x) * math.cos(k * x)
def finish(owner, kind='LINEAR'):
    ad = getattr(owner, 'animation_data', None)
    if ad and ad.action:
        for fc in ad.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = kind
def anim(ob, frames, fn):
    for f in frames:
        d = fn(f)
        if 'loc' in d: ob.location = d['loc']; ob.keyframe_insert('location', frame=f)
        if 'rot' in d: ob.rotation_euler = d['rot']; ob.keyframe_insert('rotation_euler', frame=f)
        if 'q' in d: ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = d['q']; ob.keyframe_insert('rotation_quaternion', frame=f)
        if 'scale' in d: ob.scale = d['scale'] if hasattr(d['scale'], '__len__') else (d['scale'],) * 3; ob.keyframe_insert('scale', frame=f)
    finish(ob)
def keyval(sock, frames, fn):
    for f in frames: sock.default_value = fn(f); sock.keyframe_insert('default_value', frame=f)
def keyprop(obj, prop, frames, fn):
    for f in frames: setattr(obj, prop, fn(f)); obj.keyframe_insert(prop, frame=f)
def visible(ob, f0, f1):
    for f, h in ((-100, True), (f0, False), (f1, True)): ob.hide_render = h; ob.keyframe_insert('hide_render', frame=f)
    for fc in ob.animation_data.action.fcurves:
        if fc.data_path == 'hide_render':
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'
# ------------------------------------------------------------------ materials
REF = link(bpy.data.objects.new('texref', None))
def nt(m): m.use_nodes = True; return m.node_tree.nodes, m.node_tree.links
def principled(name, base, rough=.3, metal=0.0, coat=0.0, coat_r=.03, aniso=0.0, emit=None, es=0.0, trans=0.0, ior=1.5):
    m = bpy.data.materials.new(name); n, l = nt(m); p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = (*base, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = coat_r; p.inputs['Anisotropic'].default_value = aniso
    p.inputs['Transmission Weight'].default_value = trans; p.inputs['IOR'].default_value = ior
    if emit: p.inputs['Emission Color'].default_value = (*emit, 1); p.inputs['Emission Strength'].default_value = es
    return m
def brushed(name, base=(.62, .62, .66), rough=.24):
    """brushed aluminium: anisotropic metal, roughness streaks along X"""
    m = principled(name, base, rough, metal=1.0, aniso=0.0)   # no anisotropy: per-shard tangents would patchwork; n, l = nt(m); p = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); tc.object = REF; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 90, 90)   # one fixed frame for all shards
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6; nz.inputs['Detail'].default_value = 8
    mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = rough * .55; mr.inputs['To Max'].default_value = rough * 1.5
    l.new(tc.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], nz.inputs['Vector']); l.new(nz.outputs['Fac'], mr.inputs['Value'])   # (streak noise kept in the graph but not wired: a uniform satin read cleaner)
    return m
def emis(name, col, s):
    m = bpy.data.materials.new(name); n, l = nt(m); n.remove(n['Principled BSDF']); e = n.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*col, 1); e.inputs['Strength'].default_value = s; l.new(e.outputs[0], n['Material Output'].inputs['Surface']); return m, e
def seq_tex(n, folder, start=0, interp='Linear'):
    files = sorted(f for f in os.listdir(folder) if f.endswith('.png')); t = n.new('ShaderNodeTexImage')
    im = bpy.data.images.load(folder + '/' + files[0], check_existing=True); im.source = 'SEQUENCE'; t.image = im
    u = t.image_user; u.frame_duration = len(files); u.frame_start = start; u.frame_offset = -1; u.use_auto_refresh = True; u.use_cyclic = False
    t.interpolation = interp; t.extension = 'CLIP'; return t
# ------------------------------------------------------------------ world: HDRI for reflections only; the film is transparent
Wd = bpy.data.worlds.new('W'); S.world = Wd; n, l = nt(Wd); bg = n['Background']
env = n.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI); env.image.colorspace_settings.name = 'Linear Rec.709'
mpw = n.new('ShaderNodeMapping'); tcw = n.new('ShaderNodeTexCoord'); mpw.inputs['Rotation'].default_value[2] = math.radians(130)
l.new(tcw.outputs['Generated'], mpw.inputs['Vector']); l.new(mpw.outputs['Vector'], env.inputs['Vector']); l.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = .55
WSTR = bg.inputs['Strength']
def area(name, loc, rot, size, col, energy, shape='RECTANGLE', sy=None):
    d = bpy.data.lights.new(name, 'AREA'); d.shape = shape; d.size = size; d.size_y = sy or size; d.color = col; d.energy = energy
    o = link(bpy.data.objects.new(name, d)); o.location = loc; o.rotation_euler = rot; return o
def point(name, loc, col, energy, r=.1):
    d = bpy.data.lights.new(name, 'POINT'); d.color = col; d.energy = energy; d.shadow_soft_size = r; o = link(bpy.data.objects.new(name, d)); o.location = loc; return o
def look(ob, target, roll=0.0):
    d = Vector(target) - ob.location; q = d.to_track_quat('-Z', 'Y'); ob.rotation_euler = (q @ Quaternion((0, 0, 1), roll)).to_euler()
def camera(lens=50, fit='HORIZONTAL'):
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; cd.sensor_fit = fit; cd.sensor_width = 36; cd.clip_start = .05; cd.clip_end = 400
    co = link(bpy.data.objects.new('cam', cd)); S.camera = co; return co
def cam_anim(co, frames, fn):
    for f in frames:
        pos, tgt, roll = fn(f); co.location = pos; look(co, tgt, roll); co.keyframe_insert('location', frame=f); co.keyframe_insert('rotation_euler', frame=f)
    finish(co)
def shake(f, f0, amp, dur=8, freq=1.7):
    u = (f - f0) / dur
    if u < 0 or u > 1: return Vector()
    a = amp * (1 - u) ** 2; return Vector((a * math.sin(f * freq * 2.1 + 1), 0, a * math.cos(f * freq * 2.9)))
# ------------------------------------------------------------------ geometry helpers
def rrect(w, h, r, seg=10):
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts
def slab_bm(w, h, r, d, bevel=.035, seg=10):
    """closed rounded-rect prism in XZ, thickness d along Y (front face at -d/2 faces -Y); returns bmesh"""
    bm = bmesh.new(); P = rrect(w, h, r, seg)
    fv = [bm.verts.new((x, -d / 2, z)) for x, z in P]; bv = [bm.verts.new((x, d / 2, z)) for x, z in P]
    front = bm.faces.new(list(reversed(fv))); back = bm.faces.new(bv); n = len(P)
    for i in range(n): bm.faces.new((fv[i], fv[(i + 1) % n], bv[(i + 1) % n], bv[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if bevel > 0:
        edges = [e for e in bm.edges if (e.verts[0].co.y == e.verts[1].co.y)]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=3, affect='EDGES', profile=.5)
    return bm
def bm_obj(name, bm, mats=()):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = link(bpy.data.objects.new(name, me))
    for p in me.polygons: p.use_smooth = abs(p.normal.y) < .3 and p.material_index != 2   # smooth only the rounded sides; flat faces, bezel ring and caps stay flat (no zebra)
    return o
def fracture(bm0, n_pieces, rng, cap_mat, ybias=.25):
    """recursive random-plane bisection of a closed bmesh; caps get material cap_mat; returns list of (bmesh, centre)"""
    pieces = [bm0]; tries = 0
    while len(pieces) < n_pieces and tries < n_pieces * 6:
        tries += 1; pieces.sort(key=lambda b: -sum(f.calc_area() for f in b.faces)); b = pieces.pop(0)
        c = sum((v.co for v in b.verts), Vector()) / max(1, len(b.verts))
        nrm = Vector((rng.uniform(-1, 1), rng.uniform(-ybias, ybias), rng.uniform(-1, 1))).normalized(); c = c + Vector((rng.uniform(-.25, .25), 0, rng.uniform(-.12, .12)))
        res = []
        for keep in (True, False):
            b2 = b.copy(); g = b2.verts[:] + b2.edges[:] + b2.faces[:]
            bmesh.ops.bisect_plane(b2, geom=g, plane_co=c, plane_no=nrm, clear_inner=keep, clear_outer=not keep)
            edges = [e for e in b2.edges if e.is_boundary]
            if edges:
                for fc in bmesh.ops.holes_fill(b2, edges=edges, sides=0)['faces']: fc.material_index = cap_mat
            if len(b2.verts) > 3 and len(b2.faces) > 3: res.append(b2)
            else: b2.free()
        if len(res) == 2: pieces += res; b.free()
        else:
            for x in res: x.free()
            pieces.append(b)
    out = []
    for b in pieces:
        bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4 and f.material_index == cap_mat])
        c = sum((v.co for v in b.verts), Vector()) / len(b.verts); out.append((b, c))
    return out
def planar_uv(me, x0, x1, z0, z1, off=Vector()):
    uvl = me.uv_layers.new() if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co + off; uvl.data[li].uv = ((co.x - x0) / (x1 - x0), (co.z - z0) / (z1 - z0))
# ------------------------------------------------------------------ render settings
def setup_render(w, h, f0, f1, spp=SPP, mblur=True, shutter=.5):
    R = S.render; R.engine = 'CYCLES'; R.resolution_x = int(w * SCALE); R.resolution_y = int(h * SCALE); R.resolution_percentage = 100
    R.film_transparent = True; S.cycles.film_transparent_glass = True
    R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.image_settings.color_depth = '8'; R.image_settings.compression = 40
    R.use_motion_blur = mblur; R.motion_blur_shutter = shutter
    c = S.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .06; c.adaptive_min_samples = 0
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'FAST'
    c.max_bounces = 6; c.diffuse_bounces = 1; c.glossy_bounces = 3; c.transmission_bounces = 4; c.volume_bounces = 0; c.transparent_max_bounces = 8
    c.caustics_reflective = False; c.caustics_refractive = False; c.blur_glossy = 1.0
    S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.frame_start = f0; S.frame_end = f1   # Standard: brand orange stays orange (AgX desaturates it)
    R.threads_mode = 'FIXED'; R.threads = 4
# ===================================================================================================================
OR = (1.0, .102, .0137)                 # Era orange #FF5A1F in linear (v4: exact sRGB->linear)
CREAM = (.89, .86, .79)                 # v4: #F3F0E8 in linear (v3's darker value read grey)
if SHOT == 'hook':
    V = AR == '9x16'; W_, H_ = (1080, 1920) if V else (1920, 1080)
    GLASS = principled('smoked_glass', (.018, .016, .015), .04, coat=1.0, coat_r=.01, trans=.0)
    n, l = nt(GLASS); p = n['Principled BSDF']; tx = seq_tex(n, TEX + ('slab9' if V else 'slab'), start=0)
    em = n.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; l.new(tx.outputs['Alpha'], em.inputs[0]); em.inputs[1].default_value = 4.5
    l.new(tx.outputs['Color'], p.inputs['Emission Color']); l.new(em.outputs[0], p.inputs['Emission Strength'])
    METAL = brushed('brushed', (.55, .54, .57), .48); WSTR.default_value = .045   # dark world: black glass, metal lit by the area lights
    CAP, CAPE = emis('hot_seam', (1.0, .2, .04), 0.0)
    SLW, SLH, SLD = (10.4, 3.1, .5) if V else (10.4, 1.9, .42)   # v4: the 9:16 slab is taller (two-line prompt)
    bm = slab_bm(SLW, SLH, .62 if not V else .8, SLD, bevel=.05)
    # inset the front face: the glass panel (mat 0) inside a brushed-metal bezel (mat 1)
    for f in bm.faces: f.material_index = 1
    front = [f for f in bm.faces if f.normal.y < -.99 and f.calc_center_median().y < 0][0]
    r = bmesh.ops.inset_individual(bm, faces=[front], thickness=.16, depth=.035); front.material_index = 0
    GX0, GX1, GZ0, GZ1 = -SLW / 2 + .16, SLW / 2 - .16, -SLH / 2 + .16, SLH / 2 - .16
    # the send button: an orange disc proud of the glass on the right
    rng = random.Random(41)
    parts = fracture(bm, 46, rng, 2, ybias=.3)
    SH = []
    for k, (b, c) in enumerate(parts):
        bmesh.ops.translate(b, vec=-c, verts=b.verts); o = bm_obj(f'shard{k}', b, [GLASS, METAL, CAP]); o.location = c
        planar_uv(o.data, GX0 - 0, GX1, GZ0, GZ1, off=c); SH.append(o)
    BTN_MAT = principled('btn', (0, 0, 0), 1.0, coat=0.0, emit=OR, es=1.0); BTN_MAT.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .05   # v4: reads #FF5A1F, not red-brown
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.52 if not V else .7, depth=.16, location=(SLW / 2 - .95, -SLD / 2 - .1, 0), rotation=(math.pi / 2, 0, 0))
    BTN = bpy.context.active_object; BTN.data.materials.append(BTN_MAT); bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    for p in BTN.data.polygons: p.use_smooth = abs(p.normal.y) < .9
    ARR, _ = emis('arrow', (1, 1, 1), 1.6)
    bm2 = bmesh.new()
    for (x0, z0, x1, z1) in ((-.22, 0, .2, 0), (.04, .17, .21, 0), (.04, -.17, .21, 0)):
        d = Vector((x1 - x0, 0, z1 - z0)); nn = Vector((-d.z, 0, d.x)).normalized() * .035
        vs = [bm2.verts.new(Vector((x0, -.085, z0)) + s * nn + e * d) for (s, e) in ((-1, 0), (1, 0), (1, 1), (-1, 1))]; f_ = bm2.faces.new(vs)
        if f_.normal.y > 0: f_.normal_flip()
    AO = bm_obj('arrow', bm2, [ARR]); AO.location = BTN.location.copy()
    SH.append(BTN); SH.append(AO)
    # the orange edge light: an emissive rounded-rect ring around the back edge + an orange rim light behind
    EDGE, EDGEE = emis('edge', OR, 0.0)
    ring = bmesh.new(); rad = .62 if not V else .8; P = rrect(SLW + .22, SLH + .22, rad + .11, 12); P2 = rrect(SLW + .02, SLH + .02, rad + .01, 12)
    a = [ring.verts.new((x, SLD / 2 + .03, z)) for x, z in P]; b_ = [ring.verts.new((x, SLD / 2 + .03, z)) for x, z in P2]
    for i in range(len(P)): ring.faces.new((a[i], a[(i + 1) % len(P)], b_[(i + 1) % len(P)], b_[i]))
    RING = bm_obj('edge_ring', ring, [EDGE])
    T_ENTER, T_DROP = 1.62, 2.0; F_ENTER, F_DROP = fr(T_ENTER), fr(T_DROP); FR = range(-2, 98)
    keyval(EDGEE.inputs['Strength'], FR, lambda f: 0.5 + 3.0 * eout((f - 1) / 5) * (1 - .45 * ease((f - 8) / 14)) + 1.2 * ease((f - F_ENTER) / 8))
    keyval(CAPE.inputs['Strength'], FR, lambda f: 0.0 if f < F_ENTER else 1.2 + 1.3 * ease((f - F_ENTER) / (F_DROP - F_ENTER)) * (1 - .3 * ease((f - F_DROP - 2) / 12)))
    visible(RING, -10, int(F_DROP) + 1)
    # shard motion: rest -> hairline crack (seams glow) -> blown toward camera on the drop
    CEN = Vector((SLW / 2 - .95, 0, 0)) * .35
    for k, o in enumerate(SH):
        c0 = o.location.copy(); rr = random.Random(100 + k); out = Vector((c0.x - CEN.x, 0, c0.z)); out = out.normalized() if out.length > 1e-4 else Vector((0, 0, 1))
        gap = out * rr.uniform(.02, .06) + Vector((0, -rr.uniform(.0, .05), 0)); dist = (c0 - CEN).length
        vel = out * rr.uniform(2.5, 6.5) * (.6 + .15 * dist) + Vector((0, -rr.uniform(15, 30), rr.uniform(-.5, 1.5)))
        ax = Vector((rr.uniform(-1, 1), rr.uniform(-1, 1), rr.uniform(-1, 1))).normalized(); spin = rr.uniform(4, 14) * (1 if rr.random() < .5 else -1)
        delay = dist * .006 * FPS
        def fn(f, c0=c0, gap=gap, vel=vel, ax=ax, spin=spin, delay=delay, o=o):
            if f < F_ENTER: return dict(loc=c0, q=Quaternion())
            cr = ease((f - F_ENTER) / (F_DROP - F_ENTER)); jit = Vector((0, 0, 0))
            if f < F_DROP: return dict(loc=c0 + gap * cr * (1 + .3 * math.sin(f * 2.3 + k)), q=Quaternion(ax, .02 * cr))
            t = max(0.0, (f - F_DROP - delay) / FPS); s = .5 * t + .45 * t * t   # v4: slower, shards stay on screen longer
            return dict(loc=c0 + gap + vel * s, q=Quaternion(ax, .02 + spin * s * .5))
        if o.name == 'arrow':
            fn0 = fn
            def fn(f, fn0=fn0): d = fn0(f); return d
        anim(o, FR, fn)
    # button press on Enter
    for o in (BTN, AO):
        for fc in o.animation_data.action.fcurves:
            if fc.data_path == 'location' and fc.array_index == 1:
                for kp in fc.keyframe_points:
                    f = kp.co.x
                    if F_ENTER - 2 <= f < F_DROP: kp.co.y += .09 * math.sin(math.pi * cl((f - F_ENTER + 2) / 7))
    # lights: key top-left, cool fill, orange rim behind, a sweep that crosses the brushed metal on the first beat
    area('key', (-6, -9, 7), (math.radians(55), 0, math.radians(-30)), 5, (1, .96, .92), 2000)
    area('fill', (8, -6, -2), (math.radians(100), 0, math.radians(50)), 6, (.75, .82, 1), 500)
    rim = area('rim', (0, 6, 1.5), (math.radians(-90), 0, 0), 9, (1, .4, .15), 3000, sy=3)
    keyprop(rim.data, 'energy', FR, lambda f: 1200 + 4000 * eout((f - 1) / 6) * (1 - .4 * ease((f - 10) / 12)) + 5000 * ease((f - F_ENTER) / 10))
    sw = area('sweep', (-14, -6, 2.5), (math.radians(90), math.radians(22), 0), .2, (1, .93, .85), 0, sy=8)   # v4: a thin diagonal glint (v3's 1.2-wide strip mirrored as a white block)
    anim(sw, FR, lambda f: dict(loc=(lerp(-16, 16, ease((f - 2) / 22)), -5.5, 2.2)))
    keyprop(sw.data, 'energy', FR, lambda f: 520 * (ease((f - 1) / 3) * (1 - ease((f - 21) / 4))))   # a highlight that crosses the metal, not a flash
    crack = point('crack', (CEN.x, .6, 0), (1, .35, .1), 0, 1.0)
    keyprop(crack.data, 'energy', FR, lambda f: 0 if f < F_ENTER else 4000 * ease((f - F_ENTER) / (F_DROP - F_ENTER)) * (1 - ease((f - F_DROP - 3) / 10)) + 9000 * (ease((f - F_DROP + 1) / 2) * (1 - ease((f - F_DROP) / 9))))
    # camera
    co = camera(lens=50 if not V else 40)
    hfov = 2 * math.atan(18 / co.data.lens); D0 = (SLW / (.66 if not V else .96)) / 2 / math.tan(hfov / 2); Y0, TX0 = (-24, .6) if not V else (-4, 0.0)   # v4: 9:16 slab >= 90 % of the width
    def camfn(f):
        t = f / FPS; u = eio(t / 1.15); yaw = lerp(Y0, 0, u) + 1.2 * math.sin(t * 1.3); pitch = lerp(-10, 2, u)
        d = D0 * lerp(1.22 if not V else 1.06, 1.0, u) * lerp(1, .93 if not V else .97, ease((t - 1.1) / 0.9)) * (1 + .04 * ease((t - T_DROP) / .5))
        pos = Vector((d * math.sin(math.radians(yaw)), -d * math.cos(math.radians(yaw)) * math.cos(math.radians(pitch)), -d * math.sin(math.radians(pitch))))
        pos += shake(f, F_ENTER, .03, 10) + shake(f, F_DROP, .16, 12, 1.3)
        tgt = Vector((lerp(TX0, 0, u), 0, 0)) + shake(f, F_DROP, .05, 10)
        return pos, tgt, math.radians(lerp(3, 0, u))
    cam_anim(co, FR, camfn)
    setup_render(W_, H_, 0, 95, mblur=True, shutter=.55)
elif SHOT == 'lock':
    BODY = principled('orange_chrome', OR, .26, metal=.85, coat=.5, coat_r=.03, emit=OR, es=.35)   # v4: pure Era orange body (v3 read gold)
    CHR = principled('chrome', (.96, .95, .94), .05, metal=1.0)
    DARK = principled('keyhole', (.01, .01, .01), .4)
    bm = slab_bm(1.7, 1.45, .32, .78, bevel=.09);
    BO = bm_obj('body', bm, [BODY]); BO.location = (0, 0, 0)
    # keyhole
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.13, depth=.1, location=(0, -.4, .12), rotation=(math.pi / 2, 0, 0)); kh = bpy.context.active_object; kh.data.materials.append(DARK)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -.4, -.08)); kb = bpy.context.active_object; kb.scale = (.08, .1, .32); kb.data.materials.append(DARK)
    for o in (kh, kb): o.parent = BO
    # shackle: a U tube (bezier curve with bevel), pivot on its left leg
    cu = bpy.data.curves.new('sh', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .12; cu.bevel_resolution = 6; cu.resolution_u = 24
    sp = cu.splines.new('POLY'); pts = [(-.52, 0, -.2), (-.52, 0, .55)] + [(-.52 + .52 - .52 * math.cos(math.pi * i / 16), 0, .55 + .52 * math.sin(math.pi * i / 16)) for i in range(1, 16)] + [(.52, 0, .55), (.52, 0, .1)]
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts): sp.points[i].co = (*p, 1)
    SHK = link(bpy.data.objects.new('shackle', cu)); cu.materials.append(CHR)
    piv = link(bpy.data.objects.new('pivot', None)); piv.location = (-.52, 0, .72); SHK.parent = piv; SHK.location = (.52, 0, -.72)
    # sparks
    SPK, SPKE = emis('spark', (1, .3, .06), 0)
    sparks = []
    for i in range(46):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.032); s = bpy.context.active_object; s.data.materials.append(SPK); sparks.append(s)
    FS = 6; FR = range(-2, 32)
    yaw0, yaw1, tilt = (-26, 14, 6) if VAR == 'A' else (24, -12, -4)
    anim(BO, FR, lambda f: dict(rot=(math.radians(tilt), 0, math.radians(lerp(yaw0, yaw1, eout(f / 30, 2)))), scale=(lerp(.82, 1, eout(f / 6)) * (1 + .07 * math.exp(-max(0, f - FS) / 2.5) * (f >= FS)))))
    def pv(f):
        u = (f - FS) / FPS; up = .38 * (spring(u * 2.4, 7, .45) if f >= FS else 0); rot = math.radians(-105) * (spring(u * 1.6, 6, .5) if f >= FS + 1 else 0)
        m = BO.matrix_world; return dict(loc=(-.52, 0, .72 + up), rot=(0, 0, rot))
    piv.parent = BO; anim(piv, FR, pv)
    for i, s in enumerate(sparks):
        rr = random.Random(500 + i + (VAR == 'B') * 77); side = .52 if i % 2 else -.52; p0 = Vector((side, -.1, .74))
        v = Vector((rr.uniform(-1, 1) * 2.4 + side * 2, rr.uniform(-2.5, -.3), rr.uniform(.8, 4.2))); st = FS + rr.uniform(0, 3)
        def sf(f, p0=p0, v=v, st=st):
            t = max(0.0, (f - st) / FPS); return dict(loc=p0 + v * t + Vector((0, 0, -9.8 * t * t / 2)), scale=(1.0 if f >= st else 0.001) * max(.001, 1 - t / .7))
        s.parent = BO; anim(s, FR, sf)
    keyval(SPKE.inputs['Strength'], FR, lambda f: 0 if f < FS else 3.2 * (1 - ease((f - FS) / 18)) + 1.2)
    area('key', (-3, -5, 4), (math.radians(55), 0, math.radians(-30)), 3, (1, .95, .9), 520)
    area('rim', (2.5, 3, 2.5), (math.radians(-60), 0, math.radians(150)), 3, (1, .6, .35), 900)
    area('top', (0, -1, 5), (0, 0, 0), 4, (1, 1, 1), 420); area('front', (0, -6, 1), (math.radians(90), 0, 0), 5, (1, .9, .8), 220)
    fl = point('flash', (0, -1.2, .9), (1, .5, .2), 0, .3); keyprop(fl.data, 'energy', FR, lambda f: 0 if f < FS else 160 * math.exp(-(f - FS) / 3))
    co = camera(lens=70); cam_anim(co, FR, lambda f: (Vector((0, -8.2 + .5 * eout(f / 30), .9)) + shake(f, FS, .05, 7), Vector((0, 0, .35)), 0))
    setup_render(720, 720, 0, 29, mblur=True, shutter=.5)
elif SHOT == 'mark':
    # favicon geometry (32-unit grid): bars (7,9,12x3) (7,15,9x3) (7,21,12x3), orange (21,7,2.5x19), all fully rounded
    U = .25; cx0, cz0 = 15.25, 16.5
    def g2w(x, y): return Vector(((x - cx0) * U, 0, (cz0 - y) * U))
    BARS = [(7, 9, 12, 3), (7, 15, 9, 3), (7, 21, 12, 3)]; ORB = (21, 7, 2.5, 19)
    CRM = principled('cream_lacquer', CREAM, .2, coat=1.0, coat_r=.02, emit=(.95, .85, .68), es=1.4)   # v4: emissive lift so the bars read cream
    ORM = principled('orange_lacquer', (1.0, .16, .03), .14, coat=1.0, coat_r=.02, emit=OR, es=0.0)
    ORE = ORM.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
    DEP = .9
    def capsule(x, y, w, h, mat, name):
        r = min(w, h) * U / 2 * .999; bm = slab_bm(w * U, h * U, r, DEP, bevel=.05, seg=12); o = bm_obj(name, bm, [mat]); o.location = g2w(x + w / 2, y + h / 2); return o
    PIV = link(bpy.data.objects.new('mark', None))
    PIECES = [capsule(*b_, CRM, f'bar{i}') for i, b_ in enumerate(BARS)] + [capsule(*ORB, ORM, 'obar')]
    for o in PIECES: o.parent = PIV
    # 7 tiles = 2 per cream bar (left/right halves) + 1 for the orange bar; each carries a tool label (emission texture)
    halves = []
    for i, (x, y, w, h) in enumerate(BARS):
        halves += [(x, y, w / 2, h), (x + w / 2, y, w / 2, h)]
    halves.append(ORB)
    TILES = []
    for k, (x, y, w, h) in enumerate(halves):
        m = principled(f'tile{k}', (.05, .045, .04), .2, coat=1.0, coat_r=.02); n, l = nt(m); p = n['Principled BSDF']
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + f'tile_{k}.png'); t.extension = 'CLIP'
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['Factor'].default_value = 1.0
        mx.inputs['A'].default_value = (*OR, 1); l.new(t.outputs['Alpha'], mx.inputs['Factor']); mx.inputs['B'].default_value = (1, .93, .85, 1)
        l.new(mx.outputs['Result'], p.inputs['Emission Color']); es = n.new('ShaderNodeValue'); es.outputs[0].default_value = 6
        p.inputs['Emission Strength'].default_value = 1.2
        bm = slab_bm(1.6, 1.6, .22, .14, bevel=.03); o = bm_obj(f'tile{k}', bm, [m]); planar_uv(o.data, -.8, .8, -.8, .8)
        o.parent = PIV; TILES.append((o, g2w(x + w / 2, y + h / 2), (w * U / 1.6, h * U / 1.6), p.inputs['Emission Strength']))
    F_ALL = fr(ALL); F0, F1 = int(F_ALL) - 18, 1530; FR = range(F0 - 2, F1 + 2)
    for k, (o, dst, sc, es) in enumerate(TILES):
        rr = random.Random(900 + k); ang = 2 * math.pi * k / 7 + .4; arrive = F_ALL - 1 - (6 - k) * .55
        src = Vector((math.cos(ang) * 2.4, -5.5 - rr.uniform(0, 2), math.sin(ang) * 2.2)); st = arrive - 13 - rr.uniform(0, 3)
        spin = Euler((rr.uniform(-2, 2), rr.uniform(-1, 1), rr.uniform(-2.5, 2.5)))
        def tf(f, dst=dst, src=src, st=st, arrive=arrive, sc=sc, spin=spin):
            u = cl((f - st) / (arrive - st)); e = ein(u, 2.2)
            s = 1.0 if f < arrive - 3 else lerp(1, 0, cl((f - (arrive - 3)) / 3)); sx = lerp(1, sc[0], 1 - s) ; sz = lerp(1, sc[1], 1 - s)
            sq = 1 + .25 * math.exp(-max(0, f - arrive) / 2) * (f >= arrive)
            return dict(loc=vlerp(src, dst, e), rot=(spin.x * (1 - e), spin.y * (1 - e), spin.z * (1 - e)), scale=(sx * (0.001 if f < st else 1), .9 * (0.001 if f < st else 1), sz * (0.001 if f < st else 1) * sq))
        anim(o, FR, tf); visible(o, int(st), int(F_ALL) + 1); keyval(es, FR, lambda f, arrive=arrive: .9 + 2.2 * math.exp(-max(0, f - arrive) / 2) * (f >= arrive - 1))
    for o in PIECES: visible(o, int(F_ALL) + 1, F1 + 5)
    keyval(ORE, FR, lambda f: 0 if f < F_ALL else .5 + 1.9 * math.exp(-(f - F_ALL) / 4))
    # turntable + float; the mark punches in on the slam
    T_END = 2.0 + 84 * BEAT
    def mk(f):
        t = f / FPS; tt = max(0.0, t - ALL); yaw = math.radians(-34 * math.cos(math.pi * cl((t - ALL) / (51.0 - ALL)) ) ) if t > ALL else 0
        yaw = math.radians(lerp(-8, 30, eio((t - ALL - .4) / 3.0)) - 50 * ease((t - ALL - 3.4) / 6.2)) if t > ALL else 0
        pun = 1 + .12 * math.exp(-tt * 9) * (t >= ALL)
        return dict(rot=(math.radians(4 * math.sin(tt * .9)), 0, yaw), loc=(0, 0, .06 * math.sin(tt * 1.4)), scale=pun)
    anim(PIV, FR, mk)
    # lights: key, rim, and a hard sweep light that crosses the mark every ~2 s on the end card (+ one on the slam)
    WSTR.default_value = .3
    area('key', (-5, -7, 5), (math.radians(55), 0, math.radians(-35)), 4, (1, .95, .9), 300)
    area('fill', (6, -5, -1), (math.radians(95), 0, math.radians(50)), 5, (.8, .85, 1), 120)
    area('rim', (0, 4, 3), (math.radians(-125), 0, 0), 6, (1, .45, .2), 600)
    sw = area('sweep', (-9, -4, 1), (math.radians(90), 0, 0), .6, (1, .93, .85), 0, sy=9)
    SWEEPS = [ALL + .05, 42.7, 44.6, 46.5, 48.4, 50.2]
    def swf(f):
        t = f / FPS; best = None
        for s in SWEEPS:
            if s - .05 <= t < s + .75: best = s
        x = lerp(-7, 7, ease((t - best) / .7)) if best is not None else -9
        return dict(loc=(x, -4.0, .8))
    anim(sw, FR, swf)
    keyprop(sw.data, 'energy', FR, lambda f: max([2600 * math.sin(math.pi * cl((f / FPS - s) / .7)) for s in SWEEPS] + [0]))
    flash = point('flash', (0, -2.5, 0), (1, .5, .2), 0, 2); keyprop(flash.data, 'energy', FR, lambda f: 0 if f < F_ALL else 4000 * math.exp(-(f - F_ALL) / 3.5))
    co = camera(lens=60)
    def cf(f):
        t = f / FPS; u = eout((t - ALL) / 1.1, 3); d = lerp(19.5, 15.8, u) - .25 * max(0, t - ALL - 1.1) / 9
        pos = Vector((lerp(-1.2, 0, u), -d, lerp(-.9, .2, u))) + shake(f, F_ALL, .12, 10, 1.2)
        return pos, Vector((0, 0, 0)), 0
    cam_anim(co, FR, cf)
    setup_render(1080, 1080, F0, F1, mblur=True, shutter=.5); S.view_settings.exposure = -1.0   # cream stays cream, orange stays orange
os.makedirs(WORK + '/blend', exist_ok=True)
name = {'hook': f'hook{AR}', 'lock': f'lock{VAR}', 'mark': 'mark'}[SHOT]
bpy.ops.wm.save_as_mainfile(filepath=f'{WORK}/blend/{name}.blend'); print('BUILD', name, S.frame_start, S.frame_end, S.render.resolution_x, S.render.resolution_y)
