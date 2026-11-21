#!/bin/bash
# Rebuilds POWER-EXPLAIN "This video is unedited." from disk: music -> cues -> portfolio frames -> frames (resumable, 3 workers) -> mix -> mux -> exports -> QC.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Not in git: assets/music/Ten_out_of_Ten.mp3 (fetched below, see production/MUSIC-LICENCE.md), POWER-FIVE/sfx2/*.mp3, POWER-MEANING/production/sfx-gen/*.mp3, the portfolio clips.
set -e
cd "$(dirname "$0")/.."; SHM=/dev/shm/five-explain; mkdir -p $SHM/out exports ../exports production/audio production/progress assets/music
[ -s assets/music/Ten_out_of_Ten.mp3 ] || curl -sS -L -o assets/music/Ten_out_of_Ten.mp3 "https://freemusicarchive.org/track/ten-out-of-ten/stream/"
python3 src/cues.py
[ -d $SHM/site/clips/le ] || bash src/prep.sh
python3 src/render.py --workers ${WORKERS:-3} --resume
python3 src/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 5000k -bufsize 10000k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 256k -movflags +faststart -shortest exports/POWER-EXPLAIN-16x9.mp4
cp exports/POWER-EXPLAIN-16x9.mp4 ../exports/
bash src/qc.sh
