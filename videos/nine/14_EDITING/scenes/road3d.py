"""a realistic 3D road car for the cartoon episode: layered paint, real glass, street light, no badges. road3d.py [front|side|rear]
LOOK TEST ONLY until the licence of the base model (Blender's own demo file, BMW27) is confirmed."""
import bpy, sys, os
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/home/user/nine/car/bmw/bmw27/bmw27_cpu.blend')
S = bpy.context.scene; view = sys.argv[1] if len(sys.argv) > 1 else 'front'
for o in list(bpy.data.objects):
    if o.name in ('Floor', 'Light', 'plate') or 'oundel' in o.name or o.type == 'CAMERA': bpy.data.objects.remove(o)


def mat(n, col, r=.5, m=0, **k):
    q = bpy.data.materials.get(n) or bpy.data.materials.new(n); q.use_nodes = True; t = q.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return q, t, b


# paint: metallic flakes under a hard clear coat
q, t, b = mat('CarShellNew', (.30, .012, .014), .32, .55, Coat_Weight=1., Coat_Roughness=.015, Coat_IOR=1.55)
nz = t.nodes.new('ShaderNodeTexVoronoi'); nz.inputs['Scale'].default_value = 2600
tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], nz.inputs['Vector'])
r = t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = .22; r.inputs[4].default_value = .46
t.links.new(nz.outputs['Color'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Roughness'])
mat('Glass', (.03, .04, .04), .0, 0, Transmission_Weight=.55, IOR=1.45, Coat_Weight=.6)
mat('TireRubber', (.018, .018, .019), .75); mat('ChromeMatte', (.52, .53, .55), .28, 1.); mat('Chrome', (.75, .76, .78), .08, 1.)
mat('BlackPlastic', (.012, .012, .013), .35); mat('MatteBlack', (.015, .015, .016), .6); mat('Interior', (.035, .03, .028), .7)

# street light from a real photographed sky, real asphalt
w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n = w.node_tree.nodes; n.clear(); l = w.node_tree.links
o = n.new('ShaderNodeOutputWorld'); g = n.new('ShaderNodeBackground'); e = n.new('ShaderNodeTexEnvironment')
e.image = bpy.data.images.load('/home/user/supakoto/r4/hdr/piazza_bologni.hdr'); m = n.new('ShaderNodeMapping'); c = n.new('ShaderNodeTexCoord')
m.inputs['Rotation'].default_value[2] = float(os.environ.get('ROT', '2.2'))
l.new(c.outputs['Generated'], m.inputs[0]); l.new(m.outputs[0], e.inputs[0]); l.new(e.outputs[0], g.inputs[0]); l.new(g.outputs[0], o.inputs[0]); g.inputs[1].default_value = .9
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -.02)); p = bpy.context.object
q, t, b = mat('road', (.2, .2, .2), .8); T = '/home/user/supakoto/r4/tex/asphalt_02/'
tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.3,) * 3; t.links.new(tc.outputs['Object'], mp.inputs[0])
for f, i in (('Diffuse', 'Base Color'), ('Rough', 'Roughness')):
    x = t.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(T + f + '.jpg'); t.links.new(mp.outputs[0], x.inputs[0]); t.links.new(x.outputs[0], b.inputs[i])
p.data.materials.append(q)

d = bpy.data.cameras.new('c'); k = bpy.data.objects.new('c', d); S.collection.objects.link(k); S.camera = k
L, A, d.lens = {'front': ((-7.6, -5.6, 1.45), (.45, 0, .72), 50), 'side': ((.5, -11.5, 1.3), (.5, 0, .75), 52), 'rear': ((8.6, -5.4, 1.7), (.6, 0, .72), 50)}[view]
k.location = L; k.rotation_euler = (Vector(A) - Vector(L)).to_track_quat('-Z', 'Y').to_euler()
d.dof.use_dof = True; d.dof.aperture_fstop = 4; d.dof.focus_distance = (Vector(A) - Vector(L)).length - 1.6
R = S.render; R.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 40; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 6
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .2
R.resolution_x, R.resolution_y = 1280, 720; R.resolution_percentage = 60; R.threads_mode = 'FIXED'; R.threads = 2
R.image_settings.file_format = 'JPEG'; R.filepath = f'/home/user/nine/raw/toon/{view}.jpg'; bpy.ops.render.render(write_still=True)
