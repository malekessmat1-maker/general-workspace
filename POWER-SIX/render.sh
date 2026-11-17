#!/usr/bin/env bash
# POWER-SIX v2 "Six stages. One studio. One letter.": one-command rebuild from what is on disk (v1 = git 3ca786b).
#   bash render.sh all | 16x9 | 9x16 | audio | qc
# Heavy intermediates live in /dev/shm/six (RAM disk); finals are copied to exports/ as soon as they are muxed.
# Needs: assets/gen (writer, screens), production/vo/VO.mp3, production/audio (sfx + score, see src/README in the report),
#        ../POWER-LAUNCH-FILM (portfolio, glass.js, Montserrat), ../videos/era-ai/.../three.module.min.js, Playwright (python) + /opt/pw-browsers Chromium.
set -euo pipefail
cd "$(dirname "$0")"
export TMPDIR=/dev/shm/six/tmp; mkdir -p /dev/shm/six/tmp /dev/shm/six/audio exports production/progress
python3 -c "import playwright, soundfile, pyloudnorm" 2>/dev/null || pip install -q playwright soundfile pyloudnorm
words() { [ -d /dev/shm/py/faster_whisper ] || (mkdir -p /dev/shm/py && TMPDIR=/dev/shm pip install -q --no-cache-dir --target /dev/shm/py faster-whisper)
          (cd /tmp && PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf python3 "$OLDPWD/src/words.py" > /dev/null); }
audio() { python3 src/cues.py > /dev/null; python3 src/mix.py; }
one() {
  F=$1; K=$([ "$F" = 16x9 ] && echo h || echo v)
  python3 src/prep.py; [ -f /dev/shm/six/audio/mix.wav ] || audio
  python3 src/render.py $K --workers 3 ${RESUME:-}
  D=$(python3 -c "import json;print(json.load(open('production/cues.json'))['D'])")
  ffmpeg -v error -y -framerate 30 -i /dev/shm/six/out/$K/%05d.jpg -i /dev/shm/six/audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -preset slow -crf 21 -maxrate 3400k -bufsize 6800k \
    -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -t "$D" -movflags +faststart /dev/shm/six/POWER-SIX-$F-v2.mp4
  cp /dev/shm/six/POWER-SIX-$F-v2.mp4 exports/POWER-SIX-$F-v2.mp4 && echo "wrote exports/POWER-SIX-$F-v2.mp4"
}
[ -f production/words.json ] || words
# v2: the live-site screen capture (kept in assets/web); recaptured only if missing
[ -f assets/web/h/cursor.json ] || (cd /tmp && python3 "$OLDPWD/src/capture_site.py" h && python3 "$OLDPWD/src/capture_site.py" v)
case "${1:-all}" in
  audio) audio ;;
  qc) bash src/qc.sh 16x9; bash src/qc.sh 9x16 ;;
  16x9|9x16) one "$1" ;;
  all) audio; one 16x9; one 9x16 ;;
  *) echo "usage: $0 [all|16x9|9x16|audio|qc]"; exit 1 ;;
esac
