#!/bin/bash
# POWER-TRUST: full rebuild from disk (the RAM disk is wiped on a container restart).
# Needs: pip install playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`); fonts in ../assets/fonts (Cormorant Garamond, OFL, from google/fonts).
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/trust; OUT=../exports/POWER-TRUST-16x9-v1.1.mp4; mkdir -p $SHM ../exports ../production/progress ../assets/fonts
for f in "CormorantGaramond" "CormorantGaramond-Italic"; do [ -f ../assets/fonts/$f.ttf ] || curl -sSL -o ../assets/fonts/$f.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/cormorantgaramond/$f%5Bwght%5D.ttf"; done
[ -d $SHM/frames/rawslow ] || python3 prep.py
python3 cues.py > /dev/null
python3 render.py --workers 2 --resume
python3 mix.py
EXPR='sigCount()' DUMPTO=../production/signature-count.json python3 render.py --dump > /dev/null && cat ../production/signature-count.json && echo
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset slow -crf 17 -maxrate 3400k -bufsize 6800k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -shortest $OUT
ls -la $OUT
