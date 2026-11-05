#!/usr/bin/env bash
# POWER kinetic reel: one-command render.
#   bash render.sh            -> exports/POWER-KINETIC-REEL-9x16-60fps.mp4        (PROFANITY_WORD = FUCKING)
#   bash render.sh safe       -> exports/POWER-KINETIC-REEL-9x16-60fps-SAFE.mp4   (PROFANITY_WORD = F*CKING)
#   bash render.sh audio      -> rebuild score + SFX plan/stem + master mix only
# Frames/intermediates live in /dev/shm (disk is small); only the final MP4 is written to exports/.
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
mkdir -p /dev/shm/tmp /dev/shm/out exports
audio() {
  python3 src/tools/build_cues.py
  python3 src/tools/make_typeface.py
  python3 src/audio/make_music.py
  python3 src/audio/make_sfx_events.py > /dev/null
  python3 src/audio/make_mix.py
}
render() { # <variables-json> <out>
  python3 src/tools/build_cues.py
  local raw=/dev/shm/out/raw-$$.mp4
  npx --yes hyperframes@0.9.17 render --fps 60 --workers 2 --no-browser-gpu --video-bitrate 32M --max-bitrate 40M \
    --frames-cache-dir /dev/shm/hfc --variables "$1" -o "$raw" 2>&1 | tee /dev/shm/out/render.log | grep -E "rendered in|capture ·|rror" || true
  # replace the audio with the mastered mix (-14 LUFS / <= -1 dBTP), keep the video stream bit-exact
  ffmpeg -v error -y -i "$raw" -i assets/audio/power-reel-mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 \
    -t 45 -movflags +faststart "$2"
  rm -f "$raw"
  echo "wrote $2"
}
case "${1:-main}" in
  audio) audio ;;
  main)  render '{"PROFANITY_WORD":"FUCKING"}' exports/POWER-KINETIC-REEL-9x16-60fps.mp4 ;;
  safe)  render '{"PROFANITY_WORD":"F*CKING"}' exports/POWER-KINETIC-REEL-9x16-60fps-SAFE.mp4 ;;
esac
