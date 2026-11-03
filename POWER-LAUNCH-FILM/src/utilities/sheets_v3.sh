#!/usr/bin/env bash
# v3 contact sheets: overview + dense sheets on the meter, each level, the micro-flash (every frame), and the full-power reveal.
set -euo pipefail
F="$1"; O="$2"; mkdir -p "$O"; T=/dev/shm/sheets3; rm -rf "$T"; mkdir -p "$T"
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$F"); W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$F")
TW=320; [ "$H" -gt "$W" ] && TW=180
ffmpeg -v error -i "$F" -vf "fps=1/2,scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/o_%03d.jpg"
montage "$T"/o_*.jpg -geometry +2+2 -tile 9x -background '#111' "$O/00-overview.jpg"
dense() { local n=$1 a=$2 b=$3 k=${4:-18}; rm -f "$T"/d_*.jpg
  for i in $(seq 0 $((k-1))); do t=$(python3 -c "print(round($a+($b-$a)*$i/($k-1),3))"); ffmpeg -v error -ss "$t" -i "$F" -frames:v 1 -vf "scale=${TW}:-2,drawtext=text='$t s':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/d_$(printf %02d $i).jpg"; done
  montage "$T"/d_*.jpg -geometry +2+2 -tile 6x -background '#111' "$O/$n.jpg"; }
dense 01-meter-low-power 0.8 4.2 12
dense 02-wall-shutdown 13.8 22.2 18
dense 03-power-on-surge 22.0 28.0 18
dense 04-level1-editing 28.0 44.0 24
dense 05-level2-motion 44.0 58.0 24
dense 06-level3-growth 58.0 70.0 18
# the micro-flash: every frame 70.5-72.1 (39 frames)
rm -f "$T"/m_*.jpg; ffmpeg -v error -ss 70.5 -t 1.625 -i "$F" -vf "scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=11:fontcolor=white:box=1:boxcolor=black@0.5" "$T/m_%03d.jpg"
montage "$T"/m_*.jpg -geometry +2+2 -tile 8x -background '#111' "$O/07-spark-every-frame.jpg"
dense 08-full-power-reveal 73.8 81.0 24
dense 09-endcard 81.0 90.0 12
echo "sheets in $O"
