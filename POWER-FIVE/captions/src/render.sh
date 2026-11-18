#!/bin/bash
# [VIEWER THINKING]: full rebuild from disk (the RAM disk is wiped on a container restart). Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-captions; OUT=../exports/POWER-CAPTIONS-16x9.mp4
mkdir -p ../assets/music ../production/progress ../exports ../../exports
[ -f ../assets/music/Rollin_at_5.mp3 ] || curl -sS -o ../assets/music/Rollin_at_5.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Rollin%20at%205.mp3"
python3 cues.py > /dev/null; [ -d $SHM/frames/G ] || python3 prep.py
python3 render.py --workers 2 --resume
python3 mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4500k -bufsize 9000k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
