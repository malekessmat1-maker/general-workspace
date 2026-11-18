#!/bin/bash
# ATTENTION PRO: full rebuild from disk (the RAM disk is wiped on a container restart).
# Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
# production/vo/VO.mp3 and production/audio/music_keynote.mp3 are local media (not in git). words.json is committed; analyze.py regenerates it (faster-whisper).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/keynote; OUT=../exports/POWER-KEYNOTE-16x9.mp4
mkdir -p $SHM ../production/progress ../exports
python3 cues.py > /dev/null; [ -d $SHM/frames/TC ] || python3 prep.py
python3 render.py --workers 2 --resume
python3 mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 18 -maxrate 4000k -bufsize 8000k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
ls -la $OUT
