#!/bin/bash
# Rebuilds A TEXT FROM YOU, NEXT MONTH from disk: cues -> stills -> frames (resumable, 2 workers) -> mix -> mux -> exports.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Asset not in git: assets/music/Lucid.mp3 (see production/MUSIC-LICENCE.md).
set -e
cd "$(dirname "$0")/.."; SHM=/dev/shm/five-texts; mkdir -p $SHM/out exports ../exports production/audio assets/music
[ -f assets/music/Lucid.mp3 ] || curl -sS -L -o assets/music/Lucid.mp3 "https://freemusicarchive.org/track/lucid-lofi-dreamy-chill-1/stream/"
python3 src/cues.py
[ -f $SHM/site/edit.jpg ] || bash src/prep.sh
python3 src/render.py --workers 2 --resume
python3 src/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4600k -bufsize 9200k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 256k -movflags +faststart -shortest exports/POWER-TEXTS-16x9.mp4
cp exports/POWER-TEXTS-16x9.mp4 ../exports/
bash src/qc.sh
