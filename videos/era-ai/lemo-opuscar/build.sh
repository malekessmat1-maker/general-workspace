#!/bin/sh
# One-command build of "Idea In" (Era AI): events -> mix -> frames -> mux -> size check.
set -e
LIB=${LIB:-/root/lemo-opuscar}
export LIB
HERE=$(cd "$(dirname "$0")" && pwd)
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the Lemo-Opuscar library folder"; exit 1; }
cd "$LIB"
node core/render/events.mjs "$HERE"
node core/render/readcheck.mjs "$HERE"
"$LIB/.venv/bin/python" "$HERE/mix.py"
node core/render/video.mjs "$HERE" --fps 24 --workers 2 --out "$HERE/out/video.mp4"
sh "$HERE/master.sh"
node core/render/still.mjs "$HERE" 27.6 --out "$HERE/out/still" --prefix po_ && cp "$HERE/out/still/po_27.6.jpg" "$HERE/poster.jpg"
