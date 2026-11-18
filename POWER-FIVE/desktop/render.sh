#!/usr/bin/env bash
# POWER-DESKTOP "final_FINAL_v7": one-command rebuild from disk.   bash render.sh [v2|v1|audio|mux|qc]   (default v2)
# v2 = src/film2.html + render2.py + mix2.py -> exports/POWER-DESKTOP-16x9-v2.mp4 ; v1 = film.html/render.py/mix.py -> POWER-DESKTOP-16x9.mp4
# Needs ../../POWER-LAUNCH-FILM (portfolio + Montserrat), ../../POWER-MEANING/production/sfx-gen, python playwright + the preinstalled Chromium under /opt/pw-browsers.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p exports production/progress ../exports
python3 -c "import playwright, soundfile, pyloudnorm" 2>/dev/null || pip install -q playwright soundfile pyloudnorm
M=production/audio/music; mkdir -p $M
[ -f $M/sneaky-snitch.mp3 ] || curl -sSL -o $M/sneaky-snitch.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Sneaky%20Snitch.mp3"
[ -f $M/wallpaper.mp3 ] || curl -sSL -o $M/wallpaper.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Wallpaper.mp3"
mux() { SHM=$1; NAME=$2; ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset medium -crf 19 -maxrate 5200k -bufsize 10400k \
    -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart $SHM/$NAME.mp4
  cp $SHM/$NAME.mp4 exports/$NAME.mp4; cp $SHM/$NAME.mp4 ../exports/$NAME.mp4; echo "wrote exports/$NAME.mp4"; }
case "${1:-v2}" in
  audio) python3 src/mix2.py ;;
  mux) mux /dev/shm/five-desktop2 POWER-DESKTOP-16x9-v2 ;;
  qc) bash src/qc.sh exports/POWER-DESKTOP-16x9-v2.mp4 ${2:-4.5} ;;
  v2) mkdir -p /dev/shm/five-desktop2; bash src/prep2.sh; python3 src/render2.py --workers 2 ${RESUME:-}; python3 src/mix2.py; mux /dev/shm/five-desktop2 POWER-DESKTOP-16x9-v2; bash src/qc.sh exports/POWER-DESKTOP-16x9-v2.mp4 4.5 ;;
  v1) mkdir -p /dev/shm/five-desktop; bash src/prep.sh; python3 src/render.py --workers 2 ${RESUME:-}; python3 src/mix.py; mux /dev/shm/five-desktop POWER-DESKTOP-16x9 ;;
esac
