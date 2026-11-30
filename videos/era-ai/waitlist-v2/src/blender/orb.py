# Film B: the Era orb's 3D core, a seamless 2 s loop (60 frames) rendered once with Blender 4.5 Cycles (CPU), transparent PNGs 512x512.
# A glass shell over a slowly turning ember core (noise-driven emission). B.js draws these frames as the orb's body and keeps the
# 2D voice ring and the eye on top, so the orb still reacts to its own voice. Resumable (existing frames are skipped).
# usage: blender -b --factory-startup -P orb.py -- <outdir> [spp]
import bpy, math, os, sys
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; SPP = int(argv[1]) if len(argv) > 1 else 24
os.makedirs(OUT, exist_ok=True)
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.use_light_tree = False; c.caustics_reflective = False; c.caustics_refractive = False; c.max_bounces = 8; c.transmission_bounces = 8
S.render.resolution_x = S.render.resolution_y = 512; S.render.film_transparent = True; c.film_transparent_glass = True
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.threads_mode = 'FIXED'; S.render.threads = 4
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
S.frame_start, S.frame_end = 0, 59
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.012, 0.008, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
# core: an ember sphere whose emission is a turning noise field
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.82, segments=96, ring_count=48); core = bpy.context.object; bpy.ops.object.shade_smooth()
m = bpy.data.materials.new('core'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); noise = N.new('ShaderNodeTexNoise'); ramp = N.new('ShaderNodeValToRGB'); tc = N.new('ShaderNodeTexCoord')
noise.inputs['Scale'].default_value = 2.2; noise.inputs['Detail'].default_value = 6; noise.inputs['Roughness'].default_value = .62
r = ramp.color_ramp; r.elements[0].position = .38; r.elements[0].color = (0.16, 0.012, 0.0, 1); r.elements[1].position = .7; r.elements[1].color = (1.0, 0.62, 0.30, 1)
e = r.elements.new(.54); e.color = (1.0, 0.16, 0.02, 1)
L.new(tc.outputs['Object'], noise.inputs['Vector']); L.new(noise.outputs['Fac'], ramp.inputs['Fac']); L.new(ramp.outputs['Color'], em.inputs['Color']); em.inputs['Strength'].default_value = 1.25
L.new(em.outputs[0], out.inputs['Surface']); core.data.materials.append(m)
core.rotation_mode = 'XYZ'; core.rotation_euler = (0.4, 0, 0); core.keyframe_insert('rotation_euler', frame=0)
core.rotation_euler = (0.4, 0, 2 * math.pi); core.keyframe_insert('rotation_euler', frame=60)
for fc in core.animation_data.action.fcurves:
    for k in fc.keyframe_points: k.interpolation = 'LINEAR'
# shell: clear glass with an orange rim
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=96, ring_count=48); shell = bpy.context.object; bpy.ops.object.shade_smooth()
g = bpy.data.materials.new('glass'); g.use_nodes = True; P = g.node_tree.nodes['Principled BSDF']
P.inputs['Transmission Weight'].default_value = 1.0; P.inputs['Roughness'].default_value = 0.04; P.inputs['IOR'].default_value = 1.25; P.inputs['Base Color'].default_value = (1, 0.82, 0.7, 1)
shell.data.materials.append(g)
# light + camera
bpy.ops.object.light_add(type='AREA', location=(-2.2, -2.4, 2.6)); lt = bpy.context.object; lt.data.energy = 260; lt.data.size = 2.2; lt.data.color = (1, .9, .8)
lt.rotation_euler = (math.radians(50), 0, math.radians(-40))
bpy.ops.object.light_add(type='AREA', location=(2.5, 1.5, -1.0)); l2 = bpy.context.object; l2.data.energy = 120; l2.data.size = 3; l2.data.color = (1, .45, .2)
l2.rotation_euler = (math.radians(110), 0, math.radians(120))
bpy.ops.object.camera_add(location=(0, -6, 0), rotation=(math.radians(90), 0, 0)); cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.3; S.camera = cam
for f in range(0, 60):
    fn = f'{OUT}/{f:04d}.png'
    if os.path.exists(fn): continue
    S.frame_set(f); S.render.filepath = fn + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(fn + '.tmp.png', fn); print('ORB frame', f, flush=True)
print('ORB_DONE')
