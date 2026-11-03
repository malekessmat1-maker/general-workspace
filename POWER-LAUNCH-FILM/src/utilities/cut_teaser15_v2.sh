#!/usr/bin/env bash
# v2 15 s teaser cut from the v2 preview: projector -> burst 1 -> the thwack -> burst 3 rush -> the held award -> switch + CLUNK x4 -> end card + sonic logo.
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC=exports/preview/POWER-LAUNCH-PREVIEW-v2.mp4; ME=assets/music/stems-v2/music-and-effects.flac; MIX=assets/music/power-film-mix-v2.flac
SEG=("2.0 2.4 1" "26.3 1.2 1" "50.2 1.4 1" "80.3 1.3 1" "86.3 1.3 1" "131.6 4.4 1" "150.6 3.0 2")
T=/dev/shm/t15; rm -rf "$T"; mkdir -p "$T"; n=0; : > "$T/l.txt"
for s in "${SEG[@]}"; do set -- $s     # memory-safe: one segment at a time, then concat
  src=$ME; [ "$3" = 2 ] && src=$MIX
  ffmpeg -v error -y -ss "$1" -t "$2" -i "$SRC" -ss "$1" -t "$2" -i "$src" -map 0:v -map 1:a -af "afade=t=in:d=0.03,afade=t=out:st=$(python3 -c "print($2-0.04)"):d=0.04" \
    -c:v libx264 -preset slow -crf 18 -maxrate 10M -bufsize 20M -pix_fmt yuv420p -r 24 -c:a pcm_s16le -ar 48000 "$T/s$n.mov"
  echo "file '$T/s$n.mov'" >> "$T/l.txt"; n=$((n+1)); done
ffmpeg -v error -y -f concat -safe 0 -i "$T/l.txt" -t 15.0 -c:v copy -c:a aac -b:a 320k -movflags +faststart /dev/shm/t15.mp4; rm -rf "$T"
mv /dev/shm/t15.mp4 exports/teasers/POWER-TEASER-15S-16x9-v2.mp4; src/utilities/norm_short.sh exports/teasers/POWER-TEASER-15S-16x9-v2.mp4
printf "" > exports/teasers/POWER-TEASER-15S-16x9-v2.srt   # no narration inside this cut (music + effects only)
echo "wrote exports/teasers/POWER-TEASER-15S-16x9-v2.mp4"
