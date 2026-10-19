#!/usr/bin/env bash
# Contact sheets of a source video: one thumbnail every STEP seconds from A to B, labelled with the timestamp.
# Usage: src_sheet.sh video.mp4 outprefix step [a] [b]
set -euo pipefail
V="$1"; O="$2"; ST="$3"; A="${4:-0}"; D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V"); B="${5:-$D}"
T=$(mktemp -d); n=0
for t in $(python3 -c "import numpy as np;print(' '.join(f'{x:.2f}' for x in np.arange($A,$B,$ST)))"); do
  n=$((n+1)); ffmpeg -v error -y -ss "$t" -i "$V" -frames:v 1 -vf "scale=256:150:force_original_aspect_ratio=decrease,pad=256:150:(ow-iw)/2:0,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf:text='$t':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.7" "$T/$(printf %04d $n).jpg" || true
done
p=0; for s in $(seq 1 80 $n); do p=$((p+1)); mkdir -p "$T/p$p"; for k in $(seq $s $((s+79))); do f="$T/$(printf %04d $k).jpg"; [ -f "$f" ] && cp "$f" "$T/p$p/"; done
  ffmpeg -v error -y -pattern_type glob -i "$T/p$p/*.jpg" -vf "tile=10x8" -frames:v 1 -q:v 3 "${O}-$p.jpg"; done
rm -rf "$T"; ls ${O}-*.jpg
