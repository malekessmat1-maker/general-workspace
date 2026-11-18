#!/usr/bin/env bash
# POWER-ARCADE "SURVIVE THE SCROLL": one-command rebuild from disk.   bash render.sh [v2|v1|audio|mux|qc]   (default v2)
# v2 = src/film2.html + render2.py + mix2.py -> exports/POWER-ARCADE-16x9-v2.mp4 ; v1 = film.html/render.py/mix.py -> POWER-ARCADE-16x9.mp4
# Needs ../../POWER-LAUNCH-FILM (portfolio), ../../POWER-MEANING/production/sfx-gen, python playwright + the preinstalled Chromium under /opt/pw-browsers.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p exports production/progress ../exports
python3 -c "import playwright, soundfile, pyloudnorm" 2>/dev/null || pip install -q playwright soundfile pyloudnorm
M=production/audio/music; mkdir -p $M
[ -f $M/itty-bitty-8-bit.mp3 ] || curl -sSL -o $M/itty-bitty-8-bit.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Itty%20Bitty%208%20Bit.mp3"
[ -f $M/8bit-dungeon-boss.mp3 ] || curl -sSL -o $M/8bit-dungeon-boss.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/8bit%20Dungeon%20Boss.mp3"
mux() { SHM=$1; NAME=$2; ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset medium -crf 19 -maxrate 5000k -bufsize 10000k \
    -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart $SHM/$NAME.mp4
  cp $SHM/$NAME.mp4 exports/$NAME.mp4; cp $SHM/$NAME.mp4 ../exports/$NAME.mp4; echo "wrote exports/$NAME.mp4"; }
case "${1:-v2}" in
  audio) python3 src/mix2.py ;;
  mux) mux /dev/shm/five-arcade2 POWER-ARCADE-16x9-v2 ;;
  qc) bash src/qc.sh exports/POWER-ARCADE-16x9-v2.mp4 ${2:-23} ;;
  v2) mkdir -p /dev/shm/five-arcade2; bash src/prep2.sh; python3 src/render2.py --workers 2 ${RESUME:-}; python3 src/mix2.py; mux /dev/shm/five-arcade2 POWER-ARCADE-16x9-v2; bash src/qc.sh exports/POWER-ARCADE-16x9-v2.mp4 23 ;;
  v1) mkdir -p /dev/shm/five-arcade; bash src/prep.sh; python3 src/render.py --workers 2 ${RESUME:-}; python3 src/mix.py; mux /dev/shm/five-arcade POWER-ARCADE-16x9 ;;
esac
