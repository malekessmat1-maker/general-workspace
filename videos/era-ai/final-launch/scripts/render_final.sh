#!/usr/bin/env bash
# Final pipeline for one deliverable: 4K master render (native 4K vector, upscaled footage) -> finishing -> 4K + 1080p files.
# Usage: render_final.sh <hero|vertical|square|teaser|teaser-v>
set -euo pipefail
cd "$(dirname "$0")/.."
export HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh HF_CAPTURE_PARALLEL_STREAM=true
F="$1"
case "$F" in
  hero) RES=4k; OUTN=ERA_Launch_Hero_16x9; DUR=60; DOWN=1920:1080; MAXR=6M ;;
  vertical) RES=portrait-4k; OUTN=ERA_Launch_Vertical_9x16; DUR=60; DOWN=1080:1920; MAXR=6M ;;
  square) RES=square-4k; OUTN=ERA_Launch_Square_1x1; DUR=60; DOWN=1080:1080; MAXR=5M ;;
  teaser) RES=4k; OUTN=ERA_Teaser_15s_16x9; DUR=15; DOWN=1920:1080; MAXR=8M ;;
  teaser-v) RES=portrait-4k; OUTN=ERA_Teaser_15s_9x16; DUR=15; DOWN=1080:1920; MAXR=8M ;;
esac
HF4K=1 python3 scripts/build_index.py "$F"
npx hyperframes render --fps 24 --resolution "$RES" --crf 14 --workers 2 --frames-cache-dir /dev/shm/hfc -o "/dev/shm/master-$F-4k.mp4" > "renders/render-master-$F.log" 2>&1
grep -E "rendered in" "renders/render-master-$F.log"
scripts/finish.sh "/dev/shm/master-$F-4k.mp4" "${OUTN}_4K.mp4" 2 master "$DUR"
DOWN="$DOWN" CRF=19 MAXR="$MAXR" scripts/finish.sh "/dev/shm/master-$F-4k.mp4" "${OUTN}_1080p.mp4" 1 web "$DUR"
rm -f "/dev/shm/master-$F-4k.mp4"
echo "DONE $F"
