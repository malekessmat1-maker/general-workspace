#!/bin/bash
# Rebuilds THE RECEIPT from disk: cues -> footage frames -> frames (resumable) -> mix -> mux -> exports.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Assets not in git: assets/music/Funkorama.mp3 (see production/MUSIC-LICENCE.md), assets/fonts/*.woff2 (npm pack @fontsource/vt323 @fontsource/ibm-plex-mono).
set -e
cd "$(dirname "$0")/.."; SHM=/dev/shm/five-receipt; mkdir -p $SHM/out exports ../exports production/audio
python3 src/cues.py
[ -d $SHM/site/clips/raw10 ] || bash src/prep.sh
python3 src/render.py --workers 2 --resume
python3 src/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 5500k -bufsize 11000k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 320k -movflags +faststart -shortest exports/POWER-RECEIPT-16x9.mp4
cp exports/POWER-RECEIPT-16x9.mp4 ../exports/
bash src/qc.sh
