#!/usr/bin/env bash
# POWER-DESKTOP "final_FINAL_v7": one-command rebuild from disk.   bash render.sh [all|stills|audio|mux|qc]
# Needs ../../POWER-LAUNCH-FILM (portfolio + Montserrat), ../../POWER-MEANING/production/sfx-gen, production/audio/music/*.mp3 (see production/MUSIC-LICENCE.md),
# python playwright + the preinstalled Chromium under /opt/pw-browsers (never `playwright install`). Frames live in /dev/shm/five-desktop.
set -euo pipefail
cd "$(dirname "$0")"; SHM=/dev/shm/five-desktop; mkdir -p $SHM exports production/progress ../exports
python3 -c "import playwright, soundfile, pyloudnorm" 2>/dev/null || pip install -q playwright soundfile pyloudnorm
M=production/audio/music; mkdir -p $M
[ -f $M/sneaky-snitch.mp3 ] || curl -sSL -o $M/sneaky-snitch.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Sneaky%20Snitch.mp3"
[ -f $M/wallpaper.mp3 ] || curl -sSL -o $M/wallpaper.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Wallpaper.mp3"
NAME=POWER-DESKTOP-16x9
mux() { ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 19 -maxrate 5200k -bufsize 10400k \
    -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart $SHM/$NAME.mp4
  cp $SHM/$NAME.mp4 exports/$NAME.mp4; cp $SHM/$NAME.mp4 ../exports/$NAME.mp4; echo "wrote exports/$NAME.mp4"; }
case "${1:-all}" in
  audio) python3 src/mix.py ;;
  mux) mux ;;
  qc) bash src/qc.sh exports/$NAME.mp4 ;;
  all) bash src/prep.sh; python3 src/render.py --workers 2 ${RESUME:-}; python3 src/mix.py; mux; bash src/qc.sh exports/$NAME.mp4 ;;
esac
