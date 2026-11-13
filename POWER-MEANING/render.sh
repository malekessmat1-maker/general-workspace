#!/usr/bin/env bash
# POWER "It was never the footage": one-command rebuild.
#   bash render.sh all     -> words (if missing) + cues + audio + both formats
#   bash render.sh 16x9 | 9x16 | audio | qc
# Everything heavy lives in /dev/shm/pm (RAM disk); only the two final MP4s are written to exports/.
# Needs: client Drive footage in /dev/shm/cf (shots/, shots2/), ../POWER-LAUNCH-FILM (portfolio, glass shader, font, SFX pack), Playwright Chromium.
set -euo pipefail
cd "$(dirname "$0")"
# TMPDIR must be on the RAM disk: Chromium leaves temp files behind and the root disk is nearly full (a full disk crashes every page)
export TMPDIR=/dev/shm/pm/tmp; mkdir -p /dev/shm/pm/tmp /dev/shm/pm/audio /dev/shm/pm/out exports production/progress
words() { [ -d /dev/shm/py/faster_whisper ] || (mkdir -p /dev/shm/py && TMPDIR=/dev/shm pip install -q --no-cache-dir --target /dev/shm/py faster-whisper)
          (cd /tmp && PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf python3 "$OLDPWD/src/words.py" > /dev/null); }
audio() { python3 src/cues.py > /dev/null; python3 src/music.py; python3 src/sfx_events.py > /dev/null; python3 src/mix.py; }
one() {
  F=$1; K=$([ "$F" = 16x9 ] && echo h || echo v)
  python3 src/prep.py; rm -rf /dev/shm/pm/out/$K; python3 src/render.py $K --workers 3
  D=$(python3 -c "import json;print(json.load(open('production/cues.json'))['D'])")
  ffmpeg -v error -y -framerate 30 -i /dev/shm/pm/out/$K/%05d.jpg -i /dev/shm/pm/audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 19 -maxrate 2850k -bufsize 5700k \
    -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -t "$D" -movflags +faststart /dev/shm/pm/POWER-MEANING-$F-v3.mp4
  [ "$(df --output=avail -k . | tail -1)" -gt 30000 ] && cp /dev/shm/pm/POWER-MEANING-$F-v3.mp4 exports/POWER-MEANING-$F-v3.mp4 && echo "wrote exports/POWER-MEANING-$F-v3.mp4" || echo "NOT COPIED (disk): /dev/shm/pm/POWER-MEANING-$F-v3.mp4"
}
[ -f production/words.json ] || words
[ "${1:-all}" = v31 ] || [ -f /dev/shm/pm/audio/mix.wav ] || audio
# v3.1 = the v3 pictures with the rebuilt soundtrack (src/sound31.py): no video render, the audio is remuxed with -c:v copy.
v31() { python3 src/cues.py > /dev/null; python3 src/sound31.py
  for p in 16x9:h 9x16:v; do n=${p%%:*}; k=${p##*:}; src=exports/POWER-MEANING-$n-v3.mp4; [ -f $src ] || src=exports/POWER-MEANING-$n-v3.1.mp4
    ffmpeg -v error -y -i $src -i /dev/shm/pm/audio/mix_$k.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart /dev/shm/pm/POWER-MEANING-$n-v3.1.mp4
    rm -f exports/POWER-MEANING-$n-v3.mp4; cp /dev/shm/pm/POWER-MEANING-$n-v3.1.mp4 exports/POWER-MEANING-$n-v3.1.mp4; echo "wrote exports/POWER-MEANING-$n-v3.1.mp4"; done; }
case "${1:-all}" in
  audio) audio ;;
  v31) v31 ;;
  qc) bash src/qc.sh 16x9; bash src/qc.sh 9x16 ;;
  16x9|9x16) one "$1" ;;
  all) audio; one 16x9; one 9x16 ;;
  *) echo "usage: $0 [all|16x9|9x16|audio|qc]"; exit 1 ;;
esac
