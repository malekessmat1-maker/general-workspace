#!/usr/bin/env bash
# POWER kinetic promo (16:9): one-command rebuild + render.
#   bash render.sh audio  -> VO placement, SFX plan/stem (client pack engine), music, master mix
#   bash render.sh        -> audio + video render -> exports/POWER-KATANA-COPY-16x9.mp4
# Frames/intermediates live in /dev/shm (disk is small); only the final MP4 is written to exports/.
set -euo pipefail
OUTF=${OUTF:-exports/POWER-KATANA-COPY-16x9-v2.mp4}
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
mkdir -p /dev/shm/tmp /dev/shm/out /dev/shm/work exports
audio() {
  python3 src/audio/align_vo.py
  python3 src/audio/make_sfx_events.py
  python3 src/audio/make_music.py
  python3 src/audio/make_mix.py
}
render() {
  local raw=/dev/shm/out/raw.mp4
  npx --yes hyperframes@0.9.17 render --fps 30 --workers 2 --no-browser-gpu --crf 17 --max-bitrate 14M \
    --frames-cache-dir /dev/shm/hfc -o "$raw" 2>&1 | tee /dev/shm/out/render.log | grep -E "rendered in|capture ·|rror" || true
  ffmpeg -v error -y -i "$raw" -i assets/audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 \
    -t $(grep -o 'FILM_DUR=[0-9.]*' src/words.js | cut -d= -f2) -movflags +faststart "$OUTF"
  rm -f "$raw"; echo "wrote $OUTF"
}
case "${1:-main}" in
  audio) audio ;;
  main) audio; render ;;
  video) render ;;
esac
