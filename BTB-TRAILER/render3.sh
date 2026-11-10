#!/usr/bin/env bash
# v3 = v2 + new ending ("Powered by POWER" lockup with the live glass mark) + pinned caption onsets.
#   bash render3.sh 16x9 | 9x16 | audio | all   -> exports/BTB-TRAILER-<fmt>-v3.mp4
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
export BTB_CUES=production/v3/cues.json BTB_AUDIO=/dev/shm/btb/a3/ BTB_MEDIA=/dev/shm/btb/m2 BTB_PROD=production/v3 BTB_MUS=${BTB_MUS:--18.0} BTB_DUCK=${BTB_DUCK:--11}
bash src/v2/prep2.sh; mkdir -p /dev/shm/btb/a3 production/v3/progress
python3 src/v3/cues3.py > /dev/null
[ -f /dev/shm/btb/m2/student3.mp4 ] || python3 src/v3/prep3.py student > /dev/null
audio() { python3 src/dialogue.py > /dev/shm/btb/dialogue3.log; python3 src/v3/captime3.py 2>&1 | grep -v Warn > /dev/shm/btb/captime3.log; python3 src/v3/music3.py
          python3 src/v3/build3.py 16x9 > /dev/null; SFX_SEED=${SFX_SEED:-4} python3 src/sfx.py > /dev/null; python3 src/mix.py; }
one() {
  F=$1; python3 src/v3/build3.py "$F"; raw=/dev/shm/out/btb3-raw-$F.mp4
  npx hyperframes render --fps 30 --workers 2 --no-browser-gpu --quality delivery --crf 12 --frames-cache-dir /dev/shm/hfc3 -o "$raw" 2>&1 \
    | tee /dev/shm/out/btb3-render-$F.log | grep -E "rendered in|rror|cancel" || true
  D=$(python3 -c "import json;print(json.load(open('production/v3/cues.json'))['D'])")
  ffmpeg -v error -y -i "$raw" -i /dev/shm/btb/a3/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 17 -maxrate 14M -bufsize 28M -pix_fmt yuv420p -r 30 \
    -c:a aac -b:a 320k -ar 48000 -t "$D" -movflags +faststart "exports/BTB-TRAILER-$F-v3.mp4"
  rm -f "$raw"; echo "wrote exports/BTB-TRAILER-$F-v3.mp4"
}
[ -f /dev/shm/btb/a3/mix.wav ] || audio
case "${1:-16x9}" in
  audio) audio ;;
  all) audio; one 16x9; one 9x16 ;;
  16x9|9x16) one "$1" ;;
  *) echo "usage: $0 [16x9|9x16|audio|all]"; exit 1 ;;
esac
