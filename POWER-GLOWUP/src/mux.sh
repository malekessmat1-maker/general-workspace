#!/usr/bin/env bash
# mux.sh A|B h|v  -> exports/POWER-EDITED-16x9.mp4 etc.
set -euo pipefail; cd "$(dirname "$0")/.."
V=$1; F=$2; NAME=$([ "$V" = A ] && echo EDITED || echo HOOKS); FMT=$([ "$F" = h ] && echo 16x9 || echo 9x16)
D=$(python3 -c "import json;print(json.load(open('production/plan_$V.json'))['D'])")
ffmpeg -v error -y -framerate 30 -i /dev/shm/glow/out/$V$F/%05d.jpg -i /dev/shm/glow/audio/mix_$V.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 20 -maxrate 6000k -bufsize 12000k \
  -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -t "$D" -movflags +faststart /dev/shm/glow/POWER-$NAME-$FMT.mp4
mkdir -p exports; cp /dev/shm/glow/POWER-$NAME-$FMT.mp4 exports/ && echo "wrote exports/POWER-$NAME-$FMT.mp4 $(du -h exports/POWER-$NAME-$FMT.mp4 | cut -f1)"
