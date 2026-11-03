#!/usr/bin/env bash
# Frame-exact splice of re-rendered spans into a raw render: each piece is trimmed by frame index and encoded with identical
# settings (memory-safe at 4K), then joined with the concat demuxer (stream copy). All intermediates in /dev/shm.
# Usage: splice_raw.sh <base.mp4> <out.mp4> <patch.mp4>:<start_frame>:<nframes> [...]   (patches in time order)
set -euo pipefail
BASE="$1"; OUT="$2"; shift 2; T=/dev/shm/splice; rm -rf "$T"; mkdir -p "$T"
N=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$BASE")
enc() { ffmpeg -v error -y -i "$1" -vf "trim=start_frame=$2:end_frame=$3,setpts=PTS-STARTPTS" -an -c:v libx264 -preset veryfast -crf 13 -pix_fmt yuv420p -r 24 "$4"; echo "file '$4'" >> "$T/list.txt"; }
cur=0; k=0
for p in "$@"; do IFS=: read -r file sf nf <<< "$p"
  [ "$sf" -gt "$cur" ] && enc "$BASE" "$cur" "$sf" "$T/s$k-base.mp4"
  enc "$file" 0 "$nf" "$T/s$k-patch.mp4"; cur=$((sf+nf)); k=$((k+1)); done
[ "$cur" -lt "$N" ] && enc "$BASE" "$cur" "$N" "$T/s$k-base.mp4"
ffmpeg -v error -y -f concat -safe 0 -i "$T/list.txt" -c copy "$OUT"; rm -rf "$T"
echo "spliced -> $OUT ($(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$OUT") frames, base $N)"
