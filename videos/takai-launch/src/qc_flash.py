"""Flash-rate QC (approximate WCAG 2.3 / Harding-style): counts general flashes, i.e. opposing changes of
>= 10% relative luminance where the darker state is < 0.8, per any 1-second window. Usage: qc_flash.py video"""
import sys, subprocess, numpy as np
w, h = 160, 90
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
L = []
while True:
    b = p.stdout.read(w * h * 3)
    if len(b) < w * h * 3: break
    f = np.frombuffer(b, np.uint8).reshape(h, w, 3) / 255.0
    lin = np.where(f <= 0.04045, f / 12.92, ((f + 0.055) / 1.055) ** 2.4)
    Y = lin @ [0.2126, 0.7152, 0.0722]
    L.append(np.percentile(Y, 75))        # brightness of the brighter quarter of the screen (>25% area rule)
L = np.array(L)
# find extrema-based transitions
ev = []; last = L[0]; direction = 0; ext = L[0]; ext_i = 0
for i, v in enumerate(L[1:], 1):
    if direction >= 0 and v < ext - 0.1 and min(v, ext) < 0.8:
        ev.append(i); direction = -1; ext = v
    elif direction <= 0 and v > ext + 0.1 and min(v, ext) < 0.8:
        ev.append(i); direction = 1; ext = v
    elif (direction >= 0 and v > ext) or (direction <= 0 and v < ext): ext = v
ev = np.array(ev)
fl = [((ev >= s) & (ev < s + 30)).sum() / 2 for s in range(len(L))] if len(ev) else [0]
print(f'frames {len(L)}, transitions {len(ev)}, max flashes in any 1 s window: {max(fl):.1f}')
print('transition times (s):', ' '.join(f'{e / 30:.2f}' for e in ev))
