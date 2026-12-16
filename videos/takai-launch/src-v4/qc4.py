"""QC for the v4 master: 1 fps contact sheet, flash count, near-static stretches, loudness, true peak, size.
python3 qc3.py VIDEO OUTDIR"""
import sys, os, subprocess
import numpy as np, cv2
src, od = sys.argv[1], sys.argv[2]
os.makedirs(od, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
# contact sheet + flashes + loudness: reuse the v2 QC
print(subprocess.run(['python3', os.path.join(here, '..', 'src-v2', 'qc_v2.py'), src, od], capture_output=True, text=True,
                     cwd=os.path.join(here, '..', 'src-v2')).stdout)
# near-static stretches: mean abs frame difference at 160x90 below a threshold for >= 1.5 s
w, h = 160, 90
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
                     stdout=subprocess.PIPE)
prev = None; d = []
while True:
    b = p.stdout.read(w * h)
    if len(b) < w * h: break
    f = np.frombuffer(b, np.uint8).astype(np.float32)
    if prev is not None: d.append(np.abs(f - prev).mean())
    prev = f
d = np.array(d); still = d < 0.6
runs = []; s = None
for i, v in enumerate(still):
    if v and s is None: s = i
    if (not v or i == len(still) - 1) and s is not None:
        e = i if not v else i + 1
        if (e - s) / 30 >= 1.5: runs.append((s / 30, e / 30))
        s = None
print('near-static stretches >= 1.5 s:', ', '.join(f'{a:.2f}-{b:.2f}' for a, b in runs) or 'none')
