#!/usr/bin/env bash
# Downloads every source clip used by the film into _src/ (see CREDITS.md for pages + licences).
# Mixkit: Stock Video Free License (each clip page checked for "Stock Video Free License"). archive.org: public domain.
set -euo pipefail
cd "$(dirname "$0")/.."
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
mkdir -p _src/mixkit _src/archive _src/era
MIXKIT="21617 4269 2686 2374 1128 1127 4185 39841 1781 4026 4344 4118 2788 34382 33898 4401 2273 452 2915 50551 49645 4244 28886 25575 28901 39912 51297 4231 50267 4188 40102 1704 4155"
for i in $MIXKIT; do
  [ -s "_src/mixkit/$i.mp4" ] && continue
  curl -sSf -A "$UA" -o "_src/mixkit/$i.mp4" "https://assets.mixkit.co/videos/$i/$i-1080.mp4" 2>/dev/null \
   || curl -sSf -A "$UA" -o "_src/mixkit/$i.mp4" "https://assets.mixkit.co/videos/$i/$i-720.mp4"
done
[ -s _src/archive/apollo11-255-s-4655.mp4 ] || curl -sSL -o _src/archive/apollo11-255-s-4655.mp4 "https://archive.org/download/255-s-4655/255-s-4655.mp4"
[ -s _src/archive/roundhay-1888.mp4 ] || curl -sSL -o _src/archive/roundhay-1888.mp4 "https://archive.org/download/roundhay-garden-scene-1888_202605/Roundhay%20Garden%20Scene%20(1888).mp4"
cp -n ../concepts/_footage/*.mp4 _src/era/ 2>/dev/null || true
echo "sources ready"
