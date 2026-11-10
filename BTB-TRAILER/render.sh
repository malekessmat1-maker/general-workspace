#!/usr/bin/env bash
# "Behind the Business" channel trailer: one-command build.
#   bash render.sh 16x9   -> exports/BTB-TRAILER-16x9.mp4
#   bash render.sh 9x16   -> exports/BTB-TRAILER-9x16.mp4
#   bash render.sh audio  -> dialogue + score + SFX stem + master mix only
#   bash render.sh all    -> prep (re-download episode if the RAM disk was wiped, plates, clips) + audio + both formats
# Frames, caches and extracted media live in /dev/shm (disk is tiny, RAM disk is wiped on restart); only the final MP4s go to exports/.
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
bash src/prep.sh
audio() { python3 src/dialogue.py > /dev/shm/btb/dialogue.log; python3 src/music.py; python3 src/build.py 16x9 > /dev/null; SFX_SEED=${SFX_SEED:-4} python3 src/sfx.py > /dev/null; python3 src/mix.py; }
one() {
  F=$1; python3 src/build.py "$F"; raw=/dev/shm/out/btb-raw-$F.mp4
  npx hyperframes render --fps 30 --workers 2 --no-browser-gpu --quality delivery --crf 12 --frames-cache-dir /dev/shm/hfc -o "$raw" 2>&1 \
    | tee /dev/shm/out/btb-render-$F.log | grep -E "rendered in|rror|cancel" || true
  D=$(python3 -c "import json;print(json.load(open('production/cues.json'))['D'])")
  ffmpeg -v error -y -i "$raw" -i /dev/shm/btb/audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 17 -maxrate 14M -bufsize 28M -pix_fmt yuv420p -r 30 \
    -c:a aac -b:a 320k -ar 48000 -t "$D" -movflags +faststart "exports/BTB-TRAILER-$F.mp4"
  rm -f "$raw"; echo "wrote exports/BTB-TRAILER-$F.mp4"
}
[ -f /dev/shm/btb/audio/mix.wav ] || audio
case "${1:-16x9}" in
  audio) audio ;;
  all) audio; one 16x9; one 9x16 ;;
  16x9|9x16) one "$1" ;;
  *) echo "usage: $0 [16x9|9x16|audio|all]"; exit 1 ;;
esac
