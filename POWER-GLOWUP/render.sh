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
case "${1:-all}" in
  assets) assets ;;
  A) python3 src/mix.py A; one A h; one A v ;;
  B) python3 src/mix.py B; one B h; one B v ;;
  all) python3 src/mix.py A; python3 src/mix.py B; one A h; one B h; one A v; one B v ;;
esac
