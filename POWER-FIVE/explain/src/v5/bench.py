"""Engine benchmark (inside Blender): blender -b scene.blend -P bench.py -- <CYCLES|EEVEE> <WxH> <spp> <frames,...> [mblur 0/1]
Renders the same representative frames and prints seconds per frame (the first EEVEE frame includes shader compilation)."""
import bpy, sys, time, os
a = sys.argv[sys.argv.index('--') + 1:]; eng, res, spp, frames = a[0], a[1], int(a[2]), [int(x) for x in a[3].split(',')]; mb = a[4] == '1' if len(a) > 4 else True
S = bpy.context.scene; S.render.resolution_x, S.render.resolution_y = [int(x) for x in res.split('x')]; S.render.use_motion_blur = mb
if eng == 'CYCLES': S.render.engine = 'CYCLES'; S.cycles.samples = spp
else:
    S.render.engine = 'BLENDER_EEVEE_NEXT'; S.eevee.taa_render_samples = spp
    for k, v in (('use_raytracing', True), ('use_shadows', True)):
        try: setattr(S.eevee, k, v)
        except Exception: pass
out = f'/dev/shm/five-explain5/bench_{eng}_{res}_{spp}_{int(mb)}'; os.makedirs(out, exist_ok=True)
for f in frames:
    t = time.time(); S.frame_set(f); S.render.filepath = f'{out}/{f:05d}.jpg'; bpy.ops.render.render(write_still=True); print(f'BENCH {eng} {res} spp{spp} mb{int(mb)} frame {f}: {time.time() - t:.1f}s', flush=True)
