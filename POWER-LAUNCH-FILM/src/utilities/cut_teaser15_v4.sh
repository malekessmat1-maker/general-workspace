#!/usr/bin/env bash
# v4 15 s teaser cut from the v4 preview, cut on the 75 BPM grid (segments are whole half-beats; audio = the full mix, so VO, drops and hits stay in sync):
# "What do they all have in common?" + DROP montage -> ATTENTION BUILT EMPIRES -> POWER ON -> chess -> FULL POWER -> P-mark + "Content that commands attention."
set -euo pipefail
cd "$(dirname "$0")/../.."
V=${1:-v4}
if [ "$V" = v5 ]; then SRC=exports/preview/POWER-LAUNCH-PREVIEW-v5.mp4; MIX=assets/music/power-film-mix-v5.flac; OUT=exports/teasers/POWER-TEASER-15S-16x9-v5; elif [ "$V" = v41 ]; then SRC=exports/preview/POWER-LAUNCH-PREVIEW-v4.1.mp4; MIX=assets/music/power-film-mix-v41.flac; OUT=exports/teasers/POWER-TEASER-15S-16x9-v4.1; else SRC=exports/preview/POWER-LAUNCH-PREVIEW-v4.mp4; MIX=assets/music/power-film-mix-v4.flac; OUT=exports/teasers/POWER-TEASER-15S-16x9-v4; fi
B=0.800213
seg() { python3 -c "print(round($1*$B,4), round($2*$B,4))"; }   # start beat, length beats
SEG=("7.5 5.5" "20 2" "38.5 4" "67.5 1" "92 2" "97.5 4.25")
[ "$V" != v4 ] && SEG=("11 5.5" "24 3" "42.5 3.5" "96 2" "101.5 4.75")
T=/dev/shm/t15v4; rm -rf "$T"; mkdir -p "$T"; n=0; : > "$T/l.txt"
for s in "${SEG[@]}"; do set -- $(seg $s)
  ffmpeg -v error -y -ss "$1" -t "$2" -i "$SRC" -ss "$1" -t "$2" -i "$MIX" -map 0:v -map 1:a -af "afade=t=in:d=0.012,afade=t=out:st=$(python3 -c "print($2-0.02)"):d=0.02" \
    -c:v libx264 -preset slow -crf 17 -maxrate 12M -bufsize 24M -pix_fmt yuv420p -r 24 -c:a pcm_s16le -ar 48000 "$T/s$n.mov"
  echo "file '$T/s$n.mov'" >> "$T/l.txt"; n=$((n+1)); done
ffmpeg -v error -y -f concat -safe 0 -i "$T/l.txt" -af "afade=t=out:st=14.3:d=0.7" -c:v copy -c:a aac -b:a 320k -movflags +faststart /dev/shm/t15v4.mp4; rm -rf "$T"
mv /dev/shm/t15v4.mp4 "$OUT.mp4"; src/utilities/norm_short.sh "$OUT.mp4"
printf "1\n00:00:00,000 --> 00:00:01,900\nWhat do they all have in common?\n\n2\n00:00:04,600 --> 00:00:06,000\nAttention built empires.\n\n3\n00:00:12,780 --> 00:00:14,800\nContent that commands attention.\n\n" > "$OUT.srt"
[ "$V" != v4 ] && printf "1\n00:00:00,000 --> 00:00:02,100\nWhat do they all have in common?\n\n2\n00:00:04,610 --> 00:00:06,800\nAttention built empires.\n\n3\n00:00:06,810 --> 00:00:08,550\nThis is Power.\n\n4\n00:00:12,400 --> 00:00:14,700\nContent that commands attention.\n\n" > "$OUT.srt"
echo "wrote $OUT.mp4"
