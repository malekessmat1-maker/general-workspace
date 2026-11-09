#!/usr/bin/env bash
# POWER "THIS VIDEO DOESN'T EXIST YET": one-command render.
#   bash render.sh 16x9   -> exports/POWER-MAKING-OF-16x9.mp4
#   bash render.sh 9x16   -> exports/POWER-MAKING-OF-9x16.mp4
#   bash render.sh audio  -> rebuild cue sheet + score + SFX stem + master mix only
#   bash render.sh all    -> words (faster-whisper) + audio + both formats: use after swapping the VO take (src/config.py: VO)
# Frames / temp / media cache live in /dev/shm (disk is tiny); only the final MP4 goes to exports/.
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
bash src/prep.sh
words() { [ -d /dev/shm/py/faster_whisper ] || (mkdir -p /dev/shm/py && TMPDIR=/dev/shm pip install -q --no-cache-dir --target /dev/shm/py faster-whisper); PYTHONPATH=/dev/shm/py python3 src/words.py > /dev/null; }
audio() { python3 src/cues.py > /dev/null; python3 src/music.py; python3 src/sfx_events.py > /dev/null; python3 src/mix.py; }
one() {
  F=$1; python3 src/build.py "$F"; raw=/dev/shm/out/raw-$F.mp4
  # motion blur: capture at 60 fps and average each pair of sub-frames into one 30 fps frame (MB=0 renders 30 fps directly)
  FPSR=$([ "${MB:-1}" = 1 ] && echo 60 || echo 30)
  npx hyperframes render --fps $FPSR --workers 2 --no-browser-gpu --quality delivery --crf 14 --frames-cache-dir /dev/shm/hfc -o "$raw" 2>&1 \
    | tee /dev/shm/out/render-$F.log | grep -E "rendered in|rror|cancel" || true
  D=$(python3 -c "import json;print(json.load(open('production/cues.json'))['D'])")
  VF=$([ "$FPSR" = 60 ] && echo "tmix=frames=2:weights='1 1',fps=30" || echo "null")
  ffmpeg -v error -y -i "$raw" -i /dev/shm/pm/audio/mix.wav -map 0:v:0 -map 1:a:0 -vf "$VF" -c:v libx264 -preset slow -crf 17 -maxrate 13M -bufsize 26M -pix_fmt yuv420p \
    -c:a aac -b:a 320k -ar 48000 -t "$D" -movflags +faststart "exports/POWER-MAKING-OF-$F-v2.mp4"
  rm -f "$raw"; echo "wrote exports/POWER-MAKING-OF-$F-v2.mp4"
}
[ -f /dev/shm/pm/audio/mix.wav ] || audio
case "${1:-16x9}" in
  audio) audio ;;
  all) words; audio; one 16x9; one 9x16 ;;
  16x9|9x16) one "$1" ;;
  *) echo "usage: $0 [16x9|9x16|audio|all]"; exit 1 ;;
esac
