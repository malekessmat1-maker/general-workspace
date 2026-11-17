#!/usr/bin/env bash
# POWER-GLOWUP: two films in the reference's language. One-command rebuild from what is on disk.
#   bash render.sh all | A | B | assets
# A = "EVERYTHING, EDITED." (exports/POWER-EDITED-*), B = "Pretty isn't a hook." (exports/POWER-HOOKS-*)
# Needs: assets/img (src/fetch_images.py), assets/3d (src/render3d.py), production/audio/{music,sfx,apollo}, ../POWER-LAUNCH-FILM (portfolio, Montserrat, logos), Playwright + /opt/pw-browsers.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p /dev/shm/glow exports production/progress
python3 -c "import playwright, soundfile, pyloudnorm, scipy, PIL" 2>/dev/null || pip install -q playwright soundfile pyloudnorm scipy pillow
assets() {
  [ -f production/IMAGE-SOURCES.csv ] && [ -d assets/img ] || (cd /tmp && python3 "$OLDPWD/src/fetch_images.py")
  [ -f assets/3d/crt_w.png ] || (cd /tmp && python3 "$OLDPWD/src/render3d.py")
  [ -f src/three/three.module.min.js ] || cp ../POWER-LAUNCH-FILM/assets/vendor/three.module.min.js src/three/
  python3 src/prep.py; python3 src/apollo.py
}
one() { V=$1; F=$2; python3 src/film.py $V $F --workers 4; [ -f /dev/shm/glow/audio/mix_$V.wav ] || python3 src/mix.py $V; bash src/mux.sh $V $F; }
[ -f /dev/shm/glow/lib.json ] || assets
v2() {   # v2 (exports/*-v2.mp4): bash render.sh v2
  [ -d /dev/shm/py ] || true
  [ -d /dev/shm/pyr/rembg ] || (TMPDIR=/dev/shm pip install -q --no-cache-dir --target /dev/shm/pyr rembg onnxruntime)
  [ -f /dev/shm/u2net/isnet-general-use.onnx ] || (mkdir -p /dev/shm/u2net && curl -sSL -o /dev/shm/u2net/isnet-general-use.onnx https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx)
  [ -f /dev/shm/glow/allimg.json ] || python3 -c "import glob,json,os;json.dump([os.path.basename(f)[:-4] for f in sorted(glob.glob('assets/img/*.jpg'))],open('/dev/shm/glow/allimg.json','w'))"
  [ -f /dev/shm/glow/lib2.json ] || (cd /tmp && PYTHONPATH=/dev/shm/pyr U2NET_HOME=/dev/shm/u2net python3 "$OLDPWD/src/prep2.py")
  (cd /tmp && python3 "$OLDPWD/src/render3d2.py" crt && python3 "$OLDPWD/src/render3d2.py" objects)
  bash src/prep_seq2.sh
  for j in "B h" "A h" "B v" "A v"; do set -- $j; python3 src/film2.py $1 $2 --workers 4; [ -f /dev/shm/glow/audio/mix2_$1.wav ] || python3 src/mix2.py $1; bash src/mux2.sh $1 $2; done
}
case "${1:-all}" in
  v2) v2 ;;
  assets) assets ;;
  A) python3 src/mix.py A; one A h; one A v ;;
  B) python3 src/mix.py B; one B h; one B v ;;
  all) python3 src/mix.py A; python3 src/mix.py B; one A h; one B h; one A v; one B v ;;
esac
