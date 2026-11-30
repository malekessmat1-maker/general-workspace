"""Resumable frame renderer, run inside Blender: blender -b X.blend -P render3d.py -- <out_dir> [--frames a,b,c]
Renders the scene's frame range (or the listed frames) to <out_dir>/NNNNN.png (RGBA). Skips frames already on disk (written to .tmp, renamed
when complete), prints a timing line per frame."""
import bpy, os, sys, time
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; os.makedirs(out, exist_ok=True); S = bpy.context.scene
frames = [int(x) for x in a[a.index('--frames') + 1].split(',')] if '--frames' in a else list(range(S.frame_start, S.frame_end + 1))
for f in frames:
    p = f'{out}/{f:05d}.png'
    if os.path.exists(p): continue
    t = time.time(); S.frame_set(f); S.render.filepath = p + '.tmp.png'; bpy.ops.render.render(write_still=True)
    os.replace(p + '.tmp.png', p); print(f'FRAME {f} {time.time() - t:.1f}s', flush=True)
