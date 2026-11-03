#!/usr/bin/env bash
# v3.1 15 s teaser cut from the v3.1 preview (POWER portfolio footage): LOW POWER wall -> POWER ON -> MAKE IT MOVE -> Blender chess film -> FULL POWER -> logo. Memory-safe (one segment at a time).
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC=exports/preview/POWER-LAUNCH-PREVIEW-v3.1.mp4; ME=assets/music/stems-v3/music-and-effects.flac; MIX=assets/music/power-film-mix-v3.flac
SEG=("1.0 2.8 1" "22.8 3.2 2" "44.2 0.7 1" "52.6 0.7 1" "74.0 4.4 2" "78.6 3.2 1")
T=/dev/shm/t15b; rm -rf "$T"; mkdir -p "$T"; n=0; : > "$T/l.txt"
for s in "${SEG[@]}"; do set -- $s
  src=$ME; [ "$3" = 2 ] && src=$MIX
  ffmpeg -v error -y -ss "$1" -t "$2" -i "$SRC" -ss "$1" -t "$2" -i "$src" -map 0:v -map 1:a -af "afade=t=in:d=0.03,afade=t=out:st=$(python3 -c "print($2-0.04)"):d=0.04" \
    -c:v libx264 -preset slow -crf 17 -maxrate 12M -bufsize 24M -pix_fmt yuv420p -r 24 -c:a pcm_s16le -ar 48000 "$T/s$n.mov"
  echo "file '$T/s$n.mov'" >> "$T/l.txt"; n=$((n+1)); done
ffmpeg -v error -y -f concat -safe 0 -i "$T/l.txt" -t 15.0 -c:v copy -c:a aac -b:a 320k -movflags +faststart /dev/shm/t15.mp4; rm -rf "$T"
mv /dev/shm/t15.mp4 exports/teasers/POWER-TEASER-15S-16x9-v3.1.mp4; src/utilities/norm_short.sh exports/teasers/POWER-TEASER-15S-16x9-v3.1.mp4
printf "1\n00:00:03,950 --> 00:00:05,500\nThis is Power.\n\n" > exports/teasers/POWER-TEASER-15S-16x9-v3.1.srt
echo "wrote exports/teasers/POWER-TEASER-15S-16x9-v3.1.mp4"
