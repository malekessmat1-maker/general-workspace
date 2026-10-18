#!/usr/bin/env bash
# Downloads the Mixkit source clips (each verified Free on its own page by scripts/mixkit_verify.py) into _src/mixkit/.
set -euo pipefail
cd "$(dirname "$0")/.."
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
mkdir -p _src/mixkit
IDS="${*:-$(cat _src/mixkit_index/used.txt)}"
get() { i=$1; [ -s "_src/mixkit/$i.mp4" ] && return 0
  curl -sSf -A "$UA" -o "_src/mixkit/$i.mp4" "https://assets.mixkit.co/videos/$i/$i-1080.mp4" 2>/dev/null \
   || curl -sSf -A "$UA" -o "_src/mixkit/$i.mp4" "https://assets.mixkit.co/videos/$i/$i-720.mp4" || echo "FAIL $i"; }
export -f get; export UA
printf "%s\n" $IDS | xargs -P4 -I{} bash -c 'get {}'
echo "sources ready"
