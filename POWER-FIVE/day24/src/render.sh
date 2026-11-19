#!/bin/bash
# day24 "24 HOURS": full rebuild from disk (the RAM disk is wiped on a container restart).
# Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-day24; OUT=../exports/POWER-24H-16x9.mp4; mkdir -p $SHM ../exports ../../exports ../production/audio ../production/progress
[ -f ../production/audio/music_day24.mp3 ] || curl -sSL -o ../production/audio/music_day24.mp3 "https://archive.org/download/ChrisZabriskieDirectToVideo/Chris%20Zabriskie%20-%20Direct%20to%20Video%20-%2002%20What%20Does%20Anybody%20Know%20About%20Anything.mp3"
[ -d $SHM/frames/lc3 ] || python3 prep.py
python3 cues.py > /dev/null
python3 render.py --workers 2 --resume
python3 mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 18 -maxrate 4200k -bufsize 8400k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
