#!/usr/bin/env python3
"""Flash count: per-frame mean luma of the final video; a 'flash' is a pair of opposing luma swings of at least 10% of full scale within 4 frames
(the general flash idea of WCAG 2.3.1, on whole-frame mean luma). Reports the maximum number of flashes in any 1 s window (must be under 3)."""
import subprocess, sys, numpy as np
f = sys.argv[1]; W, H = 192, 108
raw = subprocess.run(['ffmpeg', '-v', '0', '-i', f, '-vf', f'scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
L = np.frombuffer(raw, np.uint8).reshape(-1, H, W).mean((1, 2)) / 255; d = np.diff(L); ev = []
i = 0
while i < len(d):
    if abs(d[i]) >= .10:
        for j in range(i + 1, min(len(d), i + 5)):
            if abs(d[j]) >= .10 and np.sign(d[j]) != np.sign(d[i]): ev.append(i); i = j; break
    i += 1
ev = np.array(ev); mx = max([((ev >= k) & (ev < k + 30)).sum() for k in range(len(L))] or [0])
print(f'frames {len(L)}; luma swings >=10%: {(np.abs(d) >= .10).sum()}; flashes: {len(ev)} at s {[round(e / 30, 2) for e in ev]}; max flashes in any 1 s: {mx}')
