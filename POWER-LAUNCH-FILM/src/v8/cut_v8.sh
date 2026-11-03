#!/usr/bin/env bash
# v8: cut ONE short clip from a downloaded archive.org master (kept in /dev/shm/v8) into assets/v8/archival/<name>.mp4
# and append a row to src/v8/clips.tsv (name, source id, source file, in, out, crop, notes).
# Usage: cut_v8.sh <name> <src-file> <identifier> <in> <out> [vf-prefix e.g. crop=...,] [notes]
set -euo pipefail; cd "$(dirname "$0")/../.."
N=$1; case "$2" in http*) SRC=$2 ;; *) SRC=/dev/shm/v8/$2 ;; esac; ID=$3; A=$4; B=$5; PRE=${6:-}; NOTE=${7:-}
D=$(python3 -c "print(round($B-$A,3))")
ffmpeg -v error -y -ss "$A" -t "$D" -i "$SRC" -an -vf "${PRE}fps=24,scale=-2:'min(720,ih)':flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1" \
  -c:v libx264 -preset slow -crf ${CRF:-23} -pix_fmt yuv420p -movflags +faststart "assets/v8/archival/$N.mp4"
WH=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "assets/v8/archival/$N.mp4")
printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n" "$N" "$ID" "$2" "$A" "$B" "${PRE%,}" "$WH" "$NOTE" >> src/v8/clips.tsv
echo "$N $WH ${D}s $(du -k "assets/v8/archival/$N.mp4" | cut -f1)KB"
