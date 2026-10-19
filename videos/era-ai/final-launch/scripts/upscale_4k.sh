#!/usr/bin/env bash
# 4K footage set for the 4K masters (regenerable; deleted after the final renders to save disk).
# Every clip in assets/footage is upscaled 2x with lanczos; modern stock + ERA output get a mild unsharp,
# archival (h0-h2, 4:3) is only scaled (its softness is period-appropriate). Grain is added later by finish.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p assets/footage4k
ENC="-c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 24 -g 12 -keyint_min 12 -sc_threshold 0 -an -movflags +faststart"
for f in assets/footage/*.mp4; do
  b=$(basename "$f"); o="assets/footage4k/$b"; [ -s "$o" ] && continue
  case "$b" in
    h0-*|h1-*|h2-*|x-rewind*) VF="scale=iw*2:ih*2:flags=lanczos" ;;
    w-*) VF="scale=iw*2:ih*2:flags=lanczos,unsharp=5:5:0.5:5:5:0" ;;
    *) VF="scale=iw*2:ih*2:flags=lanczos,unsharp=5:5:0.55:5:5:0" ;;
  esac
  ffmpeg -v error -y -i "$f" -vf "$VF" $ENC "$o"
done
du -sh assets/footage4k
