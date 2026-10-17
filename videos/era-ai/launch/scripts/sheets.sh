#!/usr/bin/env bash
# Contact sheets of a rendered MP4: overview (25 frames), flip (9), card wall (12).
# Usage: bash scripts/sheets.sh <video.mp4> <outdir>
set -e
V="$1"; O="$2"; mkdir -p "$O"; rm -f "$O"/*.jpg
grab() { ffmpeg -v error -y -ss "$1" -i "$V" -frames:v 1 -vf "scale=480:-1,drawtext=text='$1':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6" "$2"; }
i=0; for t in 0.5 1.6 3.3 4.4 5.6 6.6 7.3 8.6 10.0 11.4 12.3 13.7 15.0 17.0 18.2 19.7 21.0 22.2 23.5 24.6 25.3 26.4 27.6 28.9 29.7; do grab $t $(printf "$O/a%02d.jpg" $i); i=$((i+1)); done
ffmpeg -v error -y -framerate 1 -i "$O/a%02d.jpg" -vf tile=5x5 -frames:v 1 "$O/sheet-overview.jpg"
i=0; for t in 22.5 22.75 22.9 22.97 23.0 23.05 23.15 23.3 23.6; do grab $t $(printf "$O/f%02d.jpg" $i); i=$((i+1)); done
ffmpeg -v error -y -framerate 1 -i "$O/f%02d.jpg" -vf tile=3x3 -frames:v 1 "$O/sheet-flip.jpg"
i=0; for t in 12.8 13.05 13.2 13.5 14.2 15.2 15.85 16.05 16.2 16.6 17.6 18.6; do grab $t $(printf "$O/w%02d.jpg" $i); i=$((i+1)); done
ffmpeg -v error -y -framerate 1 -i "$O/w%02d.jpg" -vf tile=4x3 -frames:v 1 "$O/sheet-wall.jpg"
