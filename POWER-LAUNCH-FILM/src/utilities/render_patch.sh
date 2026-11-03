#!/usr/bin/env bash
# Render one span of a format to a raw clip in /dev/shm (used to replace a span of an existing raw render before finishing).
# Usage: render_patch.sh <format> <start_s> <end_s> <out.mp4>
set -euo pipefail
cd "$(dirname "$0")/../.."
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
python3 src/utilities/build.py "$1" >/dev/null
npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --start "$2" --end "$3" -o "$4" > "renders/logs/patch-$1-$2.log" 2>&1
echo "patch $1 [$2,$3] -> $4 ($(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$4") frames)"
