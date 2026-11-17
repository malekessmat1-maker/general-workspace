#!/usr/bin/env python3
"""Selective motion blur. usage: python3 src/mblur.py 16x9|9x16 base.mp4 out.mp4
The base film is rendered crisp at 30 fps. Only the stretches with fast camera / object motion are re-rendered as
8 sub-frames per frame (the composition slowed 8x, see build.py MBSEG), averaged, and spliced over the base, so
static text is never blended and the fast moves get a real 8-sample shutter."""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F, BASE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
C = json.load(open(os.path.join(R, 'production/cues.json'))); FPS = 30; K = 8
fr = lambda t: int(round(t * FPS))
SEG = [(C['swap'], C['swap'] + 0.85),            # the storyboard sheet slides in
       (C['lift'], C['cut'] + 0.45),             # panels lift, hard cut, panels drop
       (C['pop'] - 0.15, C['move'] + 0.55),      # dioramas fold up while the camera swoops down
       (C['push'], C['sound']),                  # the push into the hero
       (C['twist'], C['twist'] + 1.3)]           # the pull-back to the desk
SEG = [(fr(a), fr(b)) for a, b in SEG]
env = dict(os.environ, TMPDIR='/dev/shm/tmp', HYPERFRAMES_EXTRACT_CACHE_DIR='/dev/shm/hfx', HYPERFRAMES_HISTORY_ROOT='/dev/shm/hfh')
parts = []
for i, (a, b) in enumerate(SEG):
    raw = f'/dev/shm/out/mb-{F}-{i}-raw.mp4'; seg = f'/dev/shm/out/mb-{F}-{i}.mp4'
    subprocess.run([sys.executable, os.path.join(R, 'src/build.py'), F], check=True, env=dict(env, MBSEG=f'{a / FPS},{b / FPS}'), stdout=subprocess.DEVNULL)
    subprocess.run(['npx', 'hyperframes', 'render', '--fps', '30', '--workers', '2', '--no-browser-gpu', '--quality', 'delivery', '--crf', '12', '--frames-cache-dir', '/dev/shm/hfc', '-o', raw],
                   cwd=R, env=env, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-vf', f"tmix=frames={K},select='eq(mod(n\\,{K})\\,{K - 1})',setpts=N/{FPS}/TB", '-r', str(FPS), '-frames:v', str(b - a),
                    '-c:v', 'libx264', '-crf', '10', '-preset', 'fast', '-pix_fmt', 'yuv420p', seg], check=True)
    os.remove(raw); parts.append((a, b, seg)); print(f'segment {i}: frames {a}-{b} blurred', flush=True)
subprocess.run([sys.executable, os.path.join(R, 'src/build.py'), F], check=True, stdout=subprocess.DEVNULL)      # leave the normal composition in place
N = fr(C['D']); ins = ['-i', BASE]; fc = []; lab = []; cur = 0
for i, (a, b, seg) in enumerate(parts):
    ins += ['-i', seg]
    if a > cur: fc.append(f'[0:v]trim=start_frame={cur}:end_frame={a},setpts=PTS-STARTPTS[b{i}]'); lab.append(f'[b{i}]')
    fc.append(f'[{i + 1}:v]setpts=PTS-STARTPTS[s{i}]'); lab.append(f'[s{i}]'); cur = b
if cur < N: fc.append(f'[0:v]trim=start_frame={cur}:end_frame={N},setpts=PTS-STARTPTS[bz]'); lab.append('[bz]')
fc.append(''.join(lab) + f'concat=n={len(lab)}:v=1:a=0[v]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-i', '/dev/shm/mk/audio/mix.wav', '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', f'{len(parts) + 1}:a:0', '-r', str(FPS),
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '13M', '-bufsize', '26M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
                '-t', str(C['D']), '-movflags', '+faststart', OUT], check=True)
for _, _, seg in parts: os.remove(seg)
print('wrote', OUT)
