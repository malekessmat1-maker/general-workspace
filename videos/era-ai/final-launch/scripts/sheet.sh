#!/usr/bin/env bash
# Frame-exact contact sheet: sheet.sh <video> <out.jpg> <start> <end> <step> <cols> [thumb_width]
set -euo pipefail
V="$1"; O="$2"; A="$3"; B="$4"; ST="$5"; C="$6"; TW="${7:-480}"
T=$(mktemp -d); n=0
for t in $(python3 -c "import numpy as np;print(' '.join(f'{x:.3f}' for x in np.arange($A,$B+1e-6,$ST)))"); do
  n=$((n+1)); ffmpeg -v error -y -ss "$t" -i "$V" -frames:v 1 -vf "scale=$TW:-2,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf:text='$t':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7" "$T/$(printf %03d $n).jpg"
done
r=$(( (n + C - 1) / C )); ffmpeg -v error -y -i "$T/%03d.jpg" -vf "tile=${C}x${r}" -frames:v 1 -q:v 3 "$O"; rm -rf "$T"; echo "$O ($n frames)"
