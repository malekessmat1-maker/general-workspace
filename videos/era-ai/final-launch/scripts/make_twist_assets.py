#!/usr/bin/env python3
"""Build the twist's editor assets from THIS film's own draft render (adapted from ../level-one/scripts/make_twist_assets.py).
  th00-th15.jpg  V1 track thumbnails sampled across the film (0-55 s)
  wave.png       A1 waveform of the hero score, 0-60 s
  x-rewind.mp4   1.3 s reverse supercut 47.3 s -> 0.95 s (accelerating, VHS glitch frames), lands on the 1888 garden
Usage: python3 scripts/make_twist_assets.py renders/draft-hero.mp4
       python3 scripts/make_twist_assets.py --placeholder   (before the first draft exists: samples the cut footage instead)
"""
import os, sys, subprocess, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
O = "assets/twist"; T = "renders/_twist"; shutil.rmtree(T, ignore_errors=True); os.makedirs(T); os.makedirs(O, exist_ok=True)
def ff(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
PH = len(sys.argv) > 1 and sys.argv[1] == "--placeholder"
D = None if PH else (sys.argv[1] if len(sys.argv) > 1 else "renders/draft-hero.mp4")
SUF = sys.argv[2] if len(sys.argv) > 2 else ""   # "", "-v" or "-s": per-format rewind only (thumbnails + waveform come from the hero master)
SIZE = {"": "1920:1080", "-v": "1080:1920", "-s": "1080:1080"}[SUF]
# film order of the cut footage, used only for the placeholder
FOOT = ["h0-roundhay", "h1-strip", "h1-moviola", "h1-splice", "h2-reels", "h2-camera", "h3-coder", "h4-woman", "h4-clock", "h4-overtime",
        "e1-looks", "e2-moto-cine", "e3-skate-edit", "e4-cook", "e5-club-ember", "e6-ask", "c-climax"]
def grab(t, vf, out):
    if D: ff("-ss", "%.3f" % t, "-i", D, "-frames:v", "1", "-vf", vf, "-q:v", "2", out)
    else:
        f = FOOT[min(len(FOOT) - 1, int(t / 48 * len(FOOT)))]
        ff("-ss", "0.4", "-i", f"assets/footage/{f}.mp4", "-frames:v", "1", "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2," + vf, "-q:v", "2", out)
if not SUF:
  TH = [1.5, 4.5, 8.0, 12.0, 16.0, 20.6, 22.8, 26.5, 29.8, 33.6, 37.0, 40.0, 43.0, 46.0, 51.5, 57.5]
  for k, t in enumerate(TH): grab(t, "scale=320:180", f"{O}/th{k:02d}.jpg")
  ff("-t", "60", "-i", "assets/audio/hero.wav", "-filter_complex", "aformat=channel_layouts=mono,compand=gain=4,showwavespic=s=2400x90:colors=0xd9cfbf", "-frames:v", "1", f"{O}/wave.png")
n = 31  # 1.3 s @ 24 fps
for k in range(n):
    u = min(1.0, k / (n - 1)); t = 0.5 + (47.3 - 0.5) * (1 - u) ** 1.6
    vf = "scale=" + SIZE
    if k % 5 in (2, 3) and k < n - 3:
        vf += (",rgbashift=rh=%d:bh=%d,noise=alls=26:allf=t,crop=iw:ih-20:0:%d,scale=" % (10 + k % 7, -(8 + k % 5), (k * 7) % 19)) + SIZE
    grab(t, vf, f"{T}/{k:03d}.jpg")
ff("-framerate", "24", "-i", f"{T}/%03d.jpg", "-vf", "eq=contrast=1.06:saturation=1.08", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "24", "-g", "12", "-an", f"assets/footage/x-rewind{SUF}.mp4")
shutil.rmtree(T)
print("twist assets ready:", sorted(os.listdir(O)))
