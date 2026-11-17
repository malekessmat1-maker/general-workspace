#!/bin/bash
# THE MUSEUM OF DEAD VIDEOS: full rebuild from disk (the RAM disk is wiped on a container restart). Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-museum; OUT=../exports/POWER-MUSEUM-16x9.mp4
python3 cues.py; [ -d $SHM/frames/sb ] || python3 prep.py
python3 render.py --workers 2 --resume
python3 mix.py
mkdir -p ../exports ../../exports
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 5000k -bufsize 10000k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
