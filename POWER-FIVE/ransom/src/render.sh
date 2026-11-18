#!/bin/bash
# Rebuilds WE HAVE YOUR FOOTAGE from disk: cues -> footage frames -> frames (resumable, 2 workers) -> mix -> mux -> exports.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Assets not in git: assets/music/Spy Glass.mp3 (see production/MUSIC-LICENCE.md), assets/fonts/*.woff2 (Google Fonts, OFL; list in assets/fonts/fonts.css).
set -e
cd "$(dirname "$0")/.."; SHM=/dev/shm/five-ransom; mkdir -p $SHM/out exports ../exports production/audio
[ -f assets/fonts/fonts.css ] || python3 src/fonts.py
[ -f "assets/music/Spy Glass.mp3" ] || curl -sS -L -o "assets/music/Spy Glass.mp3" "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Spy%20Glass.mp3"
python3 src/cues.py
[ -d $SHM/site/clips/imanraw ] || bash src/prep.sh
python3 src/render.py --workers 2 --resume
python3 src/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4600k -bufsize 9200k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 256k -movflags +faststart -shortest exports/POWER-RANSOM-16x9.mp4
cp exports/POWER-RANSOM-16x9.mp4 ../exports/
bash src/qc.sh
