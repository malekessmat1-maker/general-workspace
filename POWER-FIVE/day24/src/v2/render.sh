#!/bin/bash
# day24 v2 "24 HOURS" (a real day, a real edit): full rebuild from disk (the RAM disk is wiped on a container restart).
# Needs: pip install playwright numpy scipy soundfile pyloudnorm opencv-python-headless; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
# Stock clips (Mixkit, see ../../production/FOOTAGE-SOURCES.csv) are not in git: fetch.sh downloads any that are missing into ../../assets/stock.
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-day24b; OUT=../../exports/POWER-24H-16x9-v2.mp4; mkdir -p $SHM ../../exports ../../../exports ../../production/progress
./fetch.sh
[ -f ../../production/audio/music_day24.mp3 ] || curl -sSL -o ../../production/audio/music_day24.mp3 "https://archive.org/download/ChrisZabriskieDirectToVideo/Chris%20Zabriskie%20-%20Direct%20to%20Video%20-%2002%20What%20Does%20Anybody%20Know%20About%20Anything.mp3"
[ -d $SHM/frames/k2 ] || python3 prep.py
python3 cues.py > /dev/null
python3 render.py --workers 2 --resume
python3 mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4500k -bufsize 9000k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
cp $OUT ../../../exports/; ls -la $OUT
