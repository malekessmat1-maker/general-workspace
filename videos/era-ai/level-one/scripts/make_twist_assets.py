#!/usr/bin/env python3
"""LEVEL ONE v3: build the twist's editor assets from the v3 DRAFT render (same frames as the final up to 62.5 s).
  freeze.jpg   the last frame before the twist (62.4583 s = frame 1499 @ 24 fps), full 1920x1080
  th0-9.jpg    V1 track thumbnails sampled across the film
  wave.png     A1 waveform of the v3 track, 0-62.5 s, 1792x66
  rewind.mp4   1.45 s reverse supercut that follows the playhead's power2.in move (62.4 s -> 0), with glitch frames
Usage: python3 scripts/make_twist_assets.py renders/draft-v3.mp4
"""
import os, sys, subprocess, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
D = sys.argv[1] if len(sys.argv) > 1 else "renders/draft-v3.mp4"
O = "assets/twist"; T = "renders/_twist"; shutil.rmtree(T, ignore_errors=True); os.makedirs(T); os.makedirs(O, exist_ok=True)

def ff(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)

ff("-ss", "62.4583", "-i", D, "-frames:v", "1", "-q:v", "2", f"{O}/freeze.jpg")
for k, t in enumerate([2.0, 4.6, 7.3, 13.7, 17.0, 24.5, 28.0, 40.0, 53.0, 59.5]):
    ff("-ss", str(t), "-i", D, "-frames:v", "1", "-vf", "scale=360:-1,crop=360:150", "-q:v", "3", f"{O}/th{k}.jpg")
ff("-t", "62.5", "-i", "assets/audio/era-level-one-v3.wav", "-filter_complex",
   "aformat=channel_layouts=mono,compand=gain=4,showwavespic=s=1792x66:colors=0xd9cfbf", "-frames:v", "1", f"{O}/wave.png")

n = 35  # 1.45 s @ 24 fps
for k in range(n):
    u = min(1.0, (k / 24) / 1.4)
    t = max(0.0, 62.4 * (1 - u * u))
    vf = "scale=1072:604"
    if k % 5 in (2, 3) or k > 30:  # glitch frames: channel split + noise + line jitter
        vf += ",rgbashift=rh=%d:bh=%d,noise=alls=28:allf=t,crop=1072:592:0:%d,scale=1072:604" % (8 + k % 7, -(6 + k % 5), (k * 7) % 13)
    ff("-ss", "%.3f" % t, "-i", D, "-frames:v", "1", "-vf", vf, "-q:v", "2", f"{T}/{k:03d}.jpg")
ff("-framerate", "24", "-i", f"{T}/%03d.jpg", "-vf", "eq=contrast=1.08:saturation=1.1", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-an", f"{O}/rewind.mp4")
shutil.rmtree(T)
print("twist assets ready:", sorted(os.listdir(O)))
