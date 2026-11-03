#!/usr/bin/env bash
# v2 contact sheets: overview + dense sheets on each flashback burst, the award hold, the Act 6 dissolve, the floodlight power-on, the logo.
set -euo pipefail
F="$1"; O="$2"; mkdir -p "$O"; T=/dev/shm/sheets2; rm -rf "$T"; mkdir -p "$T"
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$F"); W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$F")
TW=320; [ "$H" -gt "$W" ] && TW=180
ffmpeg -v error -i "$F" -vf "fps=1/3,scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/o_%03d.jpg"
montage "$T"/o_*.jpg -geometry +2+2 -tile 10x -background '#111' "$O/00-overview.jpg"
dense() { local n=$1 a=$2 b=$3 k=${4:-18}; rm -f "$T"/d_*.jpg
  for i in $(seq 0 $((k-1))); do t=$(python3 -c "print(round($a+($b-$a)*$i/($k-1),3))"); ffmpeg -v error -ss "$t" -i "$F" -frames:v 1 -vf "scale=${TW}:-2,drawtext=text='$t s':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/d_$(printf %02d $i).jpg"; done
  montage "$T"/d_*.jpg -geometry +2+2 -tile 6x -background '#111' "$O/$n.jpg"; }
dense 01-burst1-childhood 23.0 27.2 18
dense 02-burst1b-childhood 29.6 37.0 18
dense 03-burst2-tennis-thwack 44.4 51.5 18
dense 04-burst2b-tennis 55.0 60.0 12
dense 05-ball-roll 61.0 65.2 12
dense 06-burst3-work 67.0 83.6 24
dense 07-award-hold 86.0 92.2 12
dense 08-act6-dissolve 98.6 121.6 24
dense 09-decision-to-power-on 129.0 136.0 18
dense 10-lit-court-to-logo 136.0 145.6 18
dense 11-endcard-sonic 147.0 155.0 12
echo "sheets in $O"
