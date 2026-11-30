# Film C: the 7-0 trophy. A gold cup turning once in 2 s (60 frames, seamless loop), Blender 4.5 Cycles CPU, transparent PNGs 720x720.
# C.js composites it on the orange FINAL SCORE card. Resumable. usage: blender -b --factory-startup -P trophy.py -- <outdir> [spp]
import bpy, bmesh, math, os, sys
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; SPP = int(argv[1]) if len(argv) > 1 else 16
os.makedirs(OUT, exist_ok=True); S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.use_light_tree = False
S.render.resolution_x = S.render.resolution_y = 720; S.render.film_transparent = True; S.render.threads_mode = 'FIXED'; S.render.threads = 4
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; WN = w.node_tree.nodes; WL = w.node_tree.links; bg = WN['Background']
tc = WN.new('ShaderNodeTexCoord'); wave = WN.new('ShaderNodeTexWave'); wave.bands_direction = 'Z'; wave.inputs['Scale'].default_value = 1.6; wave.inputs['Distortion'].default_value = 0
ramp = WN.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .55; ramp.color_ramp.elements[0].color = (0.01, 0.008, 0.006, 1); ramp.color_ramp.elements[1].position = .75; ramp.color_ramp.elements[1].color = (2.5, 2.2, 1.9, 1)
WL.new(tc.outputs['Generated'], wave.inputs['Vector']); WL.new(wave.outputs['Fac'], ramp.inputs['Fac']); WL.new(ramp.outputs['Color'], bg.inputs['Color']); bg.inputs[1].default_value = 1.0
# the cup: a lathe (screw modifier) of a profile curve
prof = [(0.0, 0), (0.62, 0), (0.62, 0.12), (0.42, 0.16), (0.40, 0.30), (0.12, 0.38), (0.09, 0.80), (0.16, 0.92), (0.55, 1.05), (0.70, 1.45), (0.74, 1.90), (0.70, 1.92), (0.66, 1.50), (0.52, 1.12), (0.0, 1.02)]
me = bpy.data.meshes.new('cup'); bm = bmesh.new(); vs = [bm.verts.new((x, 0, z)) for x, z in prof]
for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
bm.to_mesh(me); cup = bpy.data.objects.new('cup', me); S.collection.objects.link(cup)
sc = cup.modifiers.new('lathe', 'SCREW'); sc.steps = 96; sc.render_steps = 96; sc.use_smooth_shade = True; sc.axis = 'Z'
cup.modifiers.new('sub', 'SUBSURF').levels = 1
for side in (-1, 1):                                                     # handles
    bpy.ops.mesh.primitive_torus_add(major_radius=0.32, minor_radius=0.055, location=(side * 0.78, 0, 1.45), rotation=(math.radians(90), 0, 0)); h = bpy.context.object; bpy.ops.object.shade_smooth(); h.parent = cup
gold = bpy.data.materials.new('gold'); gold.use_nodes = True; P = gold.node_tree.nodes['Principled BSDF']
P.inputs['Base Color'].default_value = (1.0, 0.74, 0.32, 1); P.inputs['Metallic'].default_value = 1.0; P.inputs['Roughness'].default_value = 0.12
for o in [cup] + list(cup.children): o.data.materials.append(gold)
cup.rotation_euler = (0, 0, 0); cup.keyframe_insert('rotation_euler', frame=0); cup.rotation_euler = (0, 0, 2 * math.pi); cup.keyframe_insert('rotation_euler', frame=60)
for fc in cup.animation_data.action.fcurves:
    for k in fc.keyframe_points: k.interpolation = 'LINEAR'
for loc, en, col in [((-3, -3, 4), 900, (1, .95, .9)), ((3, -2, 1), 500, (1, .7, .4)), ((0, 3, 3), 400, (1, 1, 1))]:
    bpy.ops.object.light_add(type='AREA', location=loc); L = bpy.context.object; L.data.energy = en; L.data.size = 3; L.data.color = col
    d = (-loc[0], -loc[1], 1 - loc[2]); L.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(d[1], d[0]) + math.pi / 2)
bpy.ops.object.camera_add(location=(0, -7.5, 1.6), rotation=(math.radians(88), 0, 0)); cam = bpy.context.object; cam.data.lens = 70; S.camera = cam
for f in range(60):
    fn = f'{OUT}/{f:04d}.png'
    if os.path.exists(fn): continue
    S.frame_set(f); S.render.filepath = fn + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(fn + '.tmp.png', fn); print('TROPHY frame', f, flush=True)
print('TROPHY_DONE')
