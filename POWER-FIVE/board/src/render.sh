#!/bin/bash
# DEPARTURES: full rebuild from disk (the RAM disk is wiped on a container restart). Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-board; OUT=../exports/POWER-BOARD-16x9.mp4
mkdir -p ../assets/music ../assets/fonts ../production/progress   # assets are not in git: fetch if missing
[ -f ../assets/music/Fast_Talkin.mp3 ] || curl -sS -o ../assets/music/Fast_Talkin.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Fast%20Talkin.mp3"
[ -f ../assets/fonts/BarlowCondensed-Medium.ttf ] || curl -sS -o ../assets/fonts/BarlowCondensed-Medium.ttf "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4-Lw_3E.ttf"
[ -f ../assets/fonts/BarlowCondensed-SemiBold.ttf ] || curl -sS -o ../assets/fonts/BarlowCondensed-SemiBold.ttf "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4873_3E.ttf"
python3 cues.py > /dev/null; [ -d $SHM/frames/il ] || python3 prep.py
python3 render.py --dump
python3 render.py --workers 2 --resume
python3 mix.py
mkdir -p ../exports ../../exports
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4600k -bufsize 9200k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
