#!/usr/bin/env bash
# v4 contact sheets: overview + dense sheets on every sync point (frame-accurate around drops / hits) + per-act sheets.
set -euo pipefail
F="$1"; O="$2"; mkdir -p "$O"; T=/dev/shm/sheets4; rm -rf "$T"; mkdir -p "$T"
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$F"); W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$F")
TW=320; [ "$H" -gt "$W" ] && TW=180
ffmpeg -v error -i "$F" -vf "fps=1/2,scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/o_%03d.jpg"
montage "$T"/o_*.jpg -geometry +2+2 -tile 9x -background '#111' "$O/00-overview.jpg"
dense() { local n=$1 a=$2 b=$3 k=${4:-18}; rm -f "$T"/d_*.jpg
  for i in $(seq 0 $((k-1))); do t=$(python3 -c "print(round($a+($b-$a)*$i/($k-1),3))"); ffmpeg -v error -ss "$t" -i "$F" -frames:v 1 -vf "scale=${TW}:-2,drawtext=text='$t s':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/d_$(printf %02d $i).jpg"; done
  montage "$T"/d_*.jpg -geometry +2+2 -tile 6x -background '#111' "$O/$n.jpg"; }
frames() { local n=$1 a=$2 d=$3; rm -f "$T"/m_*.jpg; ffmpeg -v error -ss "$a" -t "$d" -i "$F" -vf "scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=11:fontcolor=white:box=1:boxcolor=black@0.5" "$T/m_%03d.jpg"
  montage "$T"/m_*.jpg -geometry +2+2 -tile 8x -background '#111' "$O/$n.jpg"; }
dense 01-cold-open-slow 0.2 7.9 18
frames 02-DROP1-every-frame-7.6-8.6 7.6 1.0
dense 03-montage 8.0 16.0 24
frames 04-touchdown-every-frame-14.0-14.8 14.0 0.8
frames 05-STOP-title-every-frame-15.7-16.5 15.7 0.8
dense 06-low-power 17.6 30.4 18
frames 07-POWER-ON-drop-every-frame-30.9-31.9 30.9 1.0
dense 08-editing 35.2 48.0 24
dense 09-motion 48.0 60.8 24
frames 10-motion-montage-every-frame-51.2-53.8 51.2 2.6
dense 11-growth 60.8 70.4 18
dense 12-callback 70.0 73.6 12
frames 13-FULL-POWER-drop-every-frame-73.2-74.2 73.2 1.0
frames 14-sonic-logo-dotland-every-frame-77.9-78.8 77.9 0.9
dense 15-endcard 78.8 88.0 12
echo "sheets in $O"
