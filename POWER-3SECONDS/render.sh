#!/usr/bin/env bash
# POWER "THREE SECONDS" one-command render.
#   bash render.sh 16x9   -> exports/POWER-3SECONDS-16x9.mp4
#   bash render.sh 9x16   -> exports/POWER-3SECONDS-9x16.mp4
#   bash render.sh audio  -> rebuild cues + score + SFX plan/stem + master mix only
# Media cache, frames and temp live in /dev/shm (disk is small); only the final MP4s go to exports/.
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
mkdir -p /dev/shm/tmp /dev/shm/out exports
bash src/tools/prep.sh
audio() { python3 src/tools/build_cues.py > /dev/null; python3 src/tools/make_typeface.py; python3 src/audio/music.py; python3 src/audio/sfx_events.py > /dev/null; python3 src/audio/mix.py; }
[ -f assets/audio/mix.wav ] || audio
case "${1:-16x9}" in
  audio) audio; exit 0 ;;
  16x9|9x16) F=$1 ;;
  *) echo "usage: $0 [16x9|9x16|audio]"; exit 1 ;;
esac
python3 src/tools/build_index.py "$F"
raw=/dev/shm/out/raw-$F.mp4
HYPERFRAMES_RENDER_DETACHED=1 npx --yes hyperframes@0.9.17 render --fps 30 --workers 2 --no-browser-gpu --quality delivery \
  --frames-cache-dir /dev/shm/hfc -o "$raw" 2>&1 | tee /dev/shm/out/render-$F.log | grep -E "rendered in|capture|beginframe|screenshot|rror" || true
# swap in the mastered mix (-14 LUFS / <= -1 dBTP); re-encode the 'delivery' intermediate (~60 Mb/s) to x264 CRF 18 to fit the disk
ffmpeg -v error -y -i "$raw" -i assets/audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 320k -ar 48000 \
  -t 35 -movflags +faststart "exports/POWER-3SECONDS-$F.mp4"
rm -f "$raw"
echo "wrote exports/POWER-3SECONDS-$F.mp4"
