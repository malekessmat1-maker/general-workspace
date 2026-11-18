#!/bin/bash
# Rebuilds THE RECEIPT v2 from disk: cues -> footage frames -> frames (resumable, 2 workers) -> mix -> mux -> exports.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Assets not in git: assets/music/Funkorama.mp3 (see production/MUSIC-LICENCE.md), assets/fonts/*.woff2 (npm pack @fontsource/vt323 @fontsource/ibm-plex-mono).
set -e
cd "$(dirname "$0")/../.."; SHM=/dev/shm/five-receipt2; mkdir -p $SHM/out exports ../exports production/audio
python3 src/v2/cues.py
[ -d $SHM/site/clips/raw30 ] || bash src/v2/prep.sh
python3 src/v2/render.py --workers 2 --resume
python3 src/v2/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix_v2.wav -c:v libx264 -preset slow -crf 20 -maxrate 4400k -bufsize 8800k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 320k -movflags +faststart -shortest exports/POWER-RECEIPT-16x9-v2.mp4
cp exports/POWER-RECEIPT-16x9-v2.mp4 ../exports/
bash src/v2/qc.sh
