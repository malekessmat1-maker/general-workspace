#!/bin/bash
# Rebuilds PICK ONE from disk: cues -> footage frames -> frames (resumable, 2 workers) -> mix -> mux -> exports.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Asset not in git: assets/music/Slam_Funk.mp3 (see production/MUSIC-LICENCE.md).
set -e
cd "$(dirname "$0")/.."; SHM=/dev/shm/five-pick; mkdir -p $SHM/out exports ../exports production/audio assets/music
[ -f assets/music/Slam_Funk.mp3 ] || curl -sS -L -o assets/music/Slam_Funk.mp3 "https://freemusicarchive.org/track/slam-funk/stream/"
python3 src/cues.py
[ -d $SHM/site/clips/r3r ] || python3 src/prep.py
python3 src/render.py --workers 2 --resume
python3 src/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4600k -bufsize 9200k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 256k -movflags +faststart -shortest exports/POWER-PICK-16x9.mp4
cp exports/POWER-PICK-16x9.mp4 ../exports/
bash src/qc.sh
