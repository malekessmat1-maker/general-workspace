#!/bin/bash
# BLUEPRINT: full rebuild from disk (the RAM disk is wiped on a container restart). Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-blueprint; OUT=../exports/POWER-BLUEPRINT-16x9.mp4
python3 cues.py > /dev/null; [ -d $SHM/frames/il ] || python3 prep.py
python3 render.py --workers 2 --resume
python3 mix.py
mkdir -p ../exports ../../exports
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4400k -bufsize 8800k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
