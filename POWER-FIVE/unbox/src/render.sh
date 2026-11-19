#!/bin/bash
# Rebuilds UNBOXING YOUR NEXT VIDEO from disk: cues -> portfolio frames -> frames (resumable, 3 workers) -> mix -> mux -> exports -> QC.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Not in git: assets/music/bassimat-859546.mp3 (see production/MUSIC-LICENCE.md).
set -e
cd "$(dirname "$0")/.."; SHM=/dev/shm/five-unbox; mkdir -p $SHM/out exports ../exports production/audio
python3 src/cues.py
[ -d $SHM/site/clips/lc ] || bash src/prep.sh
python3 src/render.py --workers 3 --resume
python3 src/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4300k -bufsize 8600k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 320k -movflags +faststart -shortest exports/POWER-UNBOX-16x9-v1.1.mp4
cp exports/POWER-UNBOX-16x9-v1.1.mp4 ../exports/
bash src/qc.sh
