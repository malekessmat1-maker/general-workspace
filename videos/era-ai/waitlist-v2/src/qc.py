#!/usr/bin/env python3
"""QC for one export: duration/size, ebur128 loudness + true peak, freezedetect/blackdetect, flashes per second, static stretches
(frame diff), 1 fps + 5 fps contact sheets. usage: qc.py <export.mp4> [5fps-sheet start] -> prints + notes/qc-<name>.txt"""
import subprocess, sys, os, re, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from config import *
Fl = sys.argv[1]; S = float(sys.argv[2]) if len(sys.argv) > 2 else 10; name = os.path.basename(Fl).replace('.mp4', ''); out = []
pr = lambda s: (print(s), out.append(s))
p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate', '-of', 'json', Fl], capture_output=True, text=True).stdout)
pr(f"{name}: {float(p['format']['duration']):.2f} s, {int(p['format']['size']) / 1e6:.2f} MB, " + ', '.join(f"{s['codec_name']} {s.get('width', '')}x{s.get('height', '')} {s.get('r_frame_rate', '')}" for s in p['streams']))
e = subprocess.run(['ffmpeg', '-nostats', '-i', Fl, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
I = re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]; TP = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', e)[-1]; LRA = re.findall(r'LRA:\s+([\d.]+) LU', e)[-1]
pr(f'loudness: integrated {I} LUFS, true peak {TP} dBTP, LRA {LRA} LU')
fd = subprocess.run(['ffmpeg', '-nostats', '-i', Fl, '-vf', 'freezedetect=n=0.003:d=1.0,blackdetect=d=0.25:pix_th=0.06', '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
ev = [l.split('] ')[-1] for l in fd.splitlines() if 'freeze_start' in l or 'freeze_duration' in l or 'black_start' in l]
pr('freezedetect(1.0 s)/blackdetect: ' + ('; '.join(ev) if ev else 'none'))
w, h = 160, 90
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', Fl, '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32); Y = fr.mean((1, 2)); dif = np.abs(np.diff(fr, axis=0)).mean((1, 2))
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
# hard pattern interrupts: frames whose difference is a spike (cut / punch / pop); longest gap between two
sp = [i for i in range(1, len(dif) - 1) if dif[i] > 2.5 and dif[i] > 3 * np.median(dif[max(0, i - 15):i + 16]) and dif[i] >= dif[i - 1]]
gaps = np.diff([0] + sp + [len(dif)]) / 30
long = [(round(([0] + sp)[k] / 30, 2), round(gp, 2)) for k, gp in enumerate(gaps) if gp > 2.0]
pr(f'gaps > 2.0 s between hard interrupts (start, length): {long or "none"}')
pr(f'hard interrupts (frame-diff spikes > 2.5/255 and > 3x the local median: cuts, punches, pops, slams): {len(sp)}; longest gap between two: {gaps.max():.2f} s at {round(([0] + sp)[int(np.argmax(gaps))] / 30, 2)} s')
Pq = WORK + '/qc'; os.makedirs(Pq, exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', Fl, '-vf', 'fps=1,scale=320:-1,tile=8x7', '-frames:v', '1', '-q:v', '3', f'{Pq}/{name}-sheet-1fps.jpg'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(S), '-t', '6', '-i', Fl, '-vf', 'fps=5,scale=320:-1,tile=6x5', '-frames:v', '1', '-q:v', '3', f'{Pq}/{name}-sheet-5fps.jpg'], check=True)
pr(f'sheets: {Pq}/{name}-sheet-1fps.jpg, {Pq}/{name}-sheet-5fps.jpg')
open(f'{NOTES}/qc-{name}.txt', 'w').write('\n'.join(out) + '\n')
