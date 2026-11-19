#!/bin/bash
# sunday "TAKE YOUR SUNDAY BACK": full rebuild from disk (the RAM disk is wiped on a container restart).
# Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-sunday; OUT=../exports/POWER-SUNDAY-16x9.mp4; mkdir -p $SHM ../exports ../../exports ../production/audio ../production/progress
[ -f ../production/audio/music_sunday.mp3 ] || curl -sSL -o ../production/audio/music_sunday.mp3 "https://archive.org/download/Audionautix_Acoustic-9870/Jason_Shaw_-_12_MORNINGS.mp3"
[ -d $SHM/frames/lcP ] || python3 prep.py
python3 cues.py > /dev/null
python3 render.py --workers 2 --resume
python3 mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 18 -maxrate 4400k -bufsize 8800k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
