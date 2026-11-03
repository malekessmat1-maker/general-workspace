#!/usr/bin/env bash
# Contact sheets of a finished render: an overview (1 frame / 3 s) + dense 12-frame sheets on every act transition and key effect.
set -euo pipefail
F="$1"; O="$2"; mkdir -p "$O"; T=/dev/shm/sheets; rm -rf "$T"; mkdir -p "$T"
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$F"); H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$F")
TW=320; [ "$H" -gt "$W" ] && TW=180
ffmpeg -v error -i "$F" -vf "fps=1/3,scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/o_%03d.jpg"
montage "$T"/o_*.jpg -geometry +2+2 -tile 10x -background '#111' "$O/00-overview.jpg"
dense() { # name start end
  local n=$1 a=$2 b=$3; rm -f "$T"/d_*.jpg
  for i in $(seq 0 11); do t=$(python3 -c "print(round($a+($b-$a)*$i/11,3))"); ffmpeg -v error -ss "$t" -i "$F" -frames:v 1 -vf "scale=${TW}:-2,drawtext=text='$t s':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/d_$(printf %02d $i).jpg"; done
  montage "$T"/d_*.jpg -geometry +2+2 -tile 6x -background '#111' "$O/$n.jpg"; }
dense 01-transition-act1-act2 18.4 21.6
dense 02-transition-act2-act3 39.6 42.2
dense 03-transition-act3-act4-ball 64.2 67.2
dense 04-transition-act4-act5 85.0 87.6
dense 05-transition-act5-act6 98.0 100.6
dense 06-transition-act6-act7 129.0 133.6
dense 07-transition-act7-act8 141.4 144.2
dense 11-key1-projector 0.8 4.2
dense 12-key2-childhood-to-present 29.4 31.8
dense 13-key3-tennis-ball 64.4 66.8
dense 14-key4-old-project-dissolve 120.4 124.6
dense 15-key5-black-turning-point 139.0 143.2
dense 16-key6-power-reveal 145.8 152.4
dense 17-key7-final-logo 158.8 164.8
echo "sheets in $O"
