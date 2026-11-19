#!/bin/bash
# MISSION: full rebuild from disk (the RAM disk is wiped on a container restart). Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
# assets/ is not in git: fonts (Anton, Barlow Condensed 600/700, Bungee; OFL) come from fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@600;700&family=Bungee,
# music from https://freemusicarchive.org/track/night-drive-4/stream/ -> assets/music/1kh-night-drive-4.mp3
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-mission; OUT=../exports/POWER-MISSION-16x9.mp4
python3 cues.py > /dev/null; [ -d $SHM/frames/bb3 ] || python3 prep.py
python3 render.py --workers 2 --resume
python3 mix.py
mkdir -p ../exports ../../exports
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset medium -crf 20 -maxrate 4400k -bufsize 8800k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 224k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
