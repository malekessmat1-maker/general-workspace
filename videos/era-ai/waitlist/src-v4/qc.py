#!/usr/bin/env python3
"""QC for one export: duration/size, ebur128 loudness + true peak, freezedetect/blackdetect, flashes per second, static stretches (frame diff),
1 fps + 5 fps contact sheets. usage: qc.py <export.mp4> <busiest-6s start> -> prints + writes notes/qc-<name>.txt"""
import subprocess, sys, os, re, json, numpy as np
from config import *
F = sys.argv[1]; S = float(sys.argv[2]) if len(sys.argv) > 2 else 30; name = os.path.basename(F).replace('.mp4', ''); out = []
pr = lambda s: (print(s), out.append(s))
p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate', '-of', 'json', F], capture_output=True, text=True).stdout)
pr(f"{name}: {float(p['format']['duration']):.2f} s, {int(p['format']['size']) / 1e6:.2f} MB, " + ', '.join(f"{s['codec_name']} {s.get('width', '')}x{s.get('height', '')} {s.get('r_frame_rate', '')}" for s in p['streams']))
e = subprocess.run(['ffmpeg', '-nostats', '-i', F, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
I = re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]; TP = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', e)[-1]; LRA = re.findall(r'LRA:\s+([\d.]+) LU', e)[-1]
pr(f'loudness: integrated {I} LUFS, true peak {TP} dBTP, LRA {LRA} LU')
fd = subprocess.run(['ffmpeg', '-nostats', '-i', F, '-vf', 'freezedetect=n=0.003:d=1.0,blackdetect=d=0.25:pix_th=0.06', '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
ev = [l.split('] ')[-1] for l in fd.splitlines() if 'freeze_start' in l or 'freeze_duration' in l or 'black_start' in l]
pr('freezedetect(1.0 s)/blackdetect: ' + ('; '.join(ev) if ev else 'none'))
# per-frame luma (flashes) and frame difference (static stretches) at 160x90
w, h = (160, 90) if p['streams'][0]['width'] > p['streams'][0]['height'] else (90, 160)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', F, '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32); Y = fr.mean((1, 2)); dif = np.abs(np.diff(fr, axis=0)).mean((1, 2))
# flash = luma rises by > 20% of full scale within 2 frames and falls back within 0.33 s (WCAG-style general flash count)
fl = [i for i in range(2, len(Y)) if Y[i] - Y[i - 2] > 51 and Y[i:i + 10].min() < Y[i] - 40]
fl2 = []; [fl2.append(i) for i in fl if not fl2 or i - fl2[-1] > 3]
mx = max([sum(1 for j in fl2 if i <= j < i + 30) for i in range(len(Y))] or [0])
pr(f'flashes (luma jump >20% and back): {len(fl2)} total at {[round(i / 30, 2) for i in fl2]}; max in any 1 s window: {mx}')
st = dif < .35; runs = []; i = 0
while i < len(st):
    if st[i]:
        j = i
        while j < len(st) and st[j]: j += 1
        if (j - i) / 30 >= .5: runs.append((round(i / 30, 2), round((j - i) / 30, 2)))
        i = j
    else: i += 1
pr(f'near-static stretches >= 0.5 s (mean abs frame diff < 0.35/255): {runs if runs else "none"}; longest {max([r[1] for r in runs] or [0])} s')
# pattern interrupts: a frame whose change from the previous frame is big in absolute terms (>= 2.5/255 mean abs diff at low res, i.e. a cut,
# punch, pop or slam) AND stands out from its neighbourhood (>= 1.6x the median change of the surrounding second). v4: max gap must be <= 1.5 s.
ev = [i + 1 for i in range(len(dif)) if dif[i] >= 2.5 and dif[i] >= 1.6 * np.median(dif[max(0, i - 15):i + 16])]
gaps = np.diff([0] + ev + [len(Y)]) / 30; gi = int(np.argmax(gaps)); starts = [0] + ev
pr(f'interrupts: {len(ev)} events, max gap {gaps.max():.2f} s (from {starts[gi] / 30:.2f} s); gaps > 1.5 s: ' + (', '.join(f'{starts[k] / 30:.2f}+{gaps[k]:.2f}' for k in range(len(gaps)) if gaps[k] > 1.5) or 'none'))
open(f'{WORK}/qc/{name}-events.txt', 'w').write(' '.join(f'{i / 30:.2f}' for i in ev))
P = WORK + '/qc'; os.makedirs(P, exist_ok=True); sc = '270:-1' if h > w else '384:-1'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', F, '-vf', f'fps=1,scale={sc},tile={"13x4" if h > w else "8x7"}', '-frames:v', '1', '-q:v', '3', f'{P}/{name}-sheet-1fps.jpg'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(S), '-t', '6', '-i', F, '-vf', f'fps=5,scale={sc},tile={"10x3" if h > w else "6x5"}', '-frames:v', '1', '-q:v', '3', f'{P}/{name}-sheet-5fps.jpg'], check=True)
pr(f'sheets: {P}/{name}-sheet-1fps.jpg, {P}/{name}-sheet-5fps.jpg')
open(f'{FILM}/notes/qc-{name}.txt', 'w').write('\n'.join(out) + '\n')
