#!/bin/bash
# Rebuilds POWER-EXPLAIN v4 ("more fire") from disk: shots + hits -> captions (+ never-early check) -> footage prep (cv2, rembg cut-outs, speed ramps)
# -> frames (resumable, 3 workers) -> mix -> mux -> exports -> QC. The voice and its word list are v3's, unchanged (src/v3/render.sh makes them).
# Needs: playwright numpy scipy soundfile pyloudnorm opencv-python; rembg[cpu] in /dev/shm/py2 (pip install --target /dev/shm/py2 "rembg[cpu]").
# Not in git: production/vo/*.wav, assets/footage/*.mp4 (URLs in production/FOOTAGE-SOURCES.csv), assets/music/Trap_Beat_Banger.mp3, the sfx libraries, the portfolio.
set -e
cd "$(dirname "$0")/../.."; ROOT=$PWD; SHM=/dev/shm/five-explain; mkdir -p $SHM/out4 exports ../exports production/audio production/progress
[ -s production/vo/voice_v3.wav ] || python3 src/v3/voice.py
python3 src/v4/shots.py; python3 src/v4/captions.py
(cd /tmp && PYTHONPATH=/dev/shm/py2 U2NET_HOME=/dev/shm/u2net python3 "$ROOT/src/v4/prep.py")
python3 src/v4/render.py --workers ${WORKERS:-3} --resume
python3 src/v4/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out4/%05d.jpg -i production/audio/mix_v4.wav -c:v libx264 -preset slow -crf 21 -maxrate 4100k -bufsize 8200k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 224k -movflags +faststart -shortest exports/POWER-EXPLAIN-16x9-v4.mp4
cp exports/POWER-EXPLAIN-16x9-v4.mp4 ../exports/
bash src/v4/qc.sh
