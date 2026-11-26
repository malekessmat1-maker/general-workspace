"""Resumable frame renderer, run inside Blender:  blender -b scene.blend -P render_frames.py -- <out_dir> <first> <last> [step] [--frames a,b,c]
Skips frames whose JPG already exists (written to a .tmp name first, renamed when complete), prints a timing line per frame."""
import bpy, os, sys, time
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; os.makedirs(out, exist_ok=True)
if '--frames' in a: frames = [int(x) for x in a[a.index('--frames') + 1].split(',')]
else: frames = list(range(int(a[1]), int(a[2]) + 1, int(a[3]) if len(a) > 3 and not a[3].startswith('--') else 1))
S = bpy.context.scene
for f in frames:
    p = f'{out}/{f:05d}.jpg'
    if os.path.exists(p): continue
    t = time.time(); S.frame_set(f); S.render.filepath = p + '.tmp.jpg'; bpy.ops.render.render(write_still=True)
    os.replace(p + '.tmp.jpg', p); print(f'FRAME {f} {time.time() - t:.1f}s', flush=True)
