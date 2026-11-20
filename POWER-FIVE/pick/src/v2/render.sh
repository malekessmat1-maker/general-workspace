#!/bin/bash
# Rebuilds PICK ONE v2 from disk: cues -> aligned pairs, keyed phone, viewers, crowd -> frames (resumable, 2 workers) -> mix -> mux -> exports.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm opencv-python-headless (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Not in git: assets/music/Slam_Funk.mp3 (production/MUSIC-LICENCE.md) and assets/footage/*.mp4 (production/FOOTAGE-SOURCES.csv has every file URL).
set -e
cd "$(dirname "$0")/../.."; SHM=/dev/shm/five-pick2; mkdir -p $SHM/out exports ../exports production/audio assets/music assets/footage
[ -f assets/music/Slam_Funk.mp3 ] || curl -sS -L -o assets/music/Slam_Funk.mp3 "https://freemusicarchive.org/track/slam-funk/stream/"
python3 - <<'PY'
import csv, os, subprocess
for r in csv.DictReader(open('production/FOOTAGE-SOURCES.csv')):
    f = 'assets/footage/' + r['local file (assets/footage/)']
    if r['file URL'] and not os.path.exists(f): subprocess.run(['curl', '-sS', '-L', '-o', f, r['file URL']], check=True)
PY
python3 src/v2/cues.py
[ -f $SHM/site/crowd/0000.jpg ] || python3 src/v2/prep.py
for i in 1 2 3 4 5; do python3 src/v2/render.py --workers 2 --resume && break; done    # the renderer can be killed when the machine runs short of memory: resume
python3 src/v2/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix2.wav -c:v libx264 -preset slow -crf 19 -maxrate 4300k -bufsize 8600k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 224k -movflags +faststart -shortest exports/POWER-PICK-16x9-v2.mp4
cp exports/POWER-PICK-16x9-v2.mp4 ../exports/
bash src/v2/qc.sh
