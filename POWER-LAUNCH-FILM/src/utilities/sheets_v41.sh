#!/usr/bin/env bash
# v4.1 contact sheets, every time read from src/v41/plan.json: overview, per-act dense sheets, and frame-by-frame sheets around every
# drop, the hard stop, and each stressed word (ATTENTION / POWER / MOVE / FINAL) +-0.5 s, plus the sonic-logo dot landing.
set -euo pipefail
F="$1"; O="$2"; mkdir -p "$O"; T=/dev/shm/sheets41; rm -rf "$T"; mkdir -p "$T"
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$F"); W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$F")
TW=320; [ "$H" -gt "$W" ] && TW=180
eval "$(python3 - <<'PY'
import json; import os; p = json.load(open(os.environ.get('PLAN', 'src/v41/plan.json'))); S = {s['id']: s for s in p['scenes']}; m = p['vo_meta']
v = dict(D1=p['drops'][0], D2=p['drops'][1], D3=p['drops'][2], STOP=p['stop'], KA=m['v4_06']['keyAt'], KP=m['v4_13']['keyAt'], KM=m['v4_16']['keyAt'], KF=m['v4_20']['keyAt'],
         DOT=p['T8v4']['dotland'], END=p['dur'])
for s in p['scenes']: v[s['id'].replace('-', '_').upper() + '_A'] = s['start']; v[s['id'].replace('-', '_').upper() + '_B'] = s['start'] + s['dur']
print(' '.join(f'{k}={x:.3f}' for k, x in v.items()))
PY
)"
ffmpeg -v error -i "$F" -vf "fps=1/2,scale=${TW}:-2,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/o_%03d.jpg"
montage "$T"/o_*.jpg -geometry +2+2 -tile 9x -background '#111' "$O/00-overview.jpg"
dense() { local n=$1 a=$2 b=$3 k=${4:-18}; rm -f "$T"/d_*.jpg
  for i in $(seq 0 $((k-1))); do t=$(python3 -c "print(round($a+($b-$a)*$i/($k-1),3))"); ffmpeg -v error -ss "$t" -i "$F" -frames:v 1 -vf "scale=${TW}:-2,drawtext=text='$t s':x=4:y=4:fontsize=12:fontcolor=white:box=1:boxcolor=black@0.5" "$T/d_$(printf %02d $i).jpg"; done
  montage "$T"/d_*.jpg -geometry +2+2 -tile 6x -background '#111' "$O/$n.jpg"; }
frames() { local n=$1 c=$2; local a; a=$(python3 -c "print(max(0,$c-0.5))"); rm -f "$T"/m_*.jpg
  ffmpeg -v error -ss "$a" -t 1.0 -i "$F" -vf "scale=${TW}:-2,drawtext=text='%{pts\:hms} (+$a)':x=4:y=4:fontsize=11:fontcolor=white:box=1:boxcolor=black@0.5" "$T/m_%03d.jpg"
  montage "$T"/m_*.jpg -geometry +2+2 -tile 8x -background '#111' "$O/$n.jpg"; }
dense 01-cold-open "$V4_OPEN_A" "$V4_OPEN_B" 30
frames "02-DROP1-$D1" "$D1"; frames "03-ATTENTION-touchdown-$KA" "$KA"; frames "04-STOP-title-$STOP" "$STOP"
dense 05-low-power "$V4_A12_A" "$V4_A12_B" 18
frames "06-POWER-ON-drop-$D2" "$D2"; frames "07-POWER-word-$KP" "$KP"
dense 08-editing "$V4_A4_A" "$V4_A4_B" 24
frames "09-MOVE-word-$KM" "$KM"; dense 10-motion "$V4_A5_A" "$V4_A5_B" 24
dense 11-growth "$V4_A6_A" "$V4_A6_B" 18; frames "12-FINAL-word-$KF" "$KF"
dense 13-callback "$V4_A78_A" "$D3" 12; frames "14-FULL-POWER-drop-$D3" "$D3"; frames "15-sonic-logo-$DOT" "$DOT"
dense 16-endcard "$DOT" "$END" 12
echo "sheets in $O"
