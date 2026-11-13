#!/usr/bin/env bash
# QC for one export: 1 fps contact sheet, black / freeze scan, loudness, caption timing.  usage: bash src/qc.sh 16x9|9x16
set -euo pipefail; cd "$(dirname "$0")/.."
F=${1:-16x9}; K=$([ "$F" = 16x9 ] && echo h || echo v); V=/dev/shm/pm/POWER-MEANING-$F-v3.mp4; [ -f $V ] || V=exports/POWER-MEANING-$F-v3.mp4; O=/dev/shm/pm/qc/$F; rm -rf $O; mkdir -p $O
if [ "$F" = 16x9 ]; then S=480:270; T=8x8; else S=270:480; T=10x6; fi
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of compact $V
ffmpeg -v error -y -i $V -vf "fps=1,scale=$S,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=$T" -frames:v 1 -update 1 $O/sheet-1fps.jpg
echo "--- black (blackdetect d>=0.1):"; ffmpeg -v info -i $V -vf blackdetect=d=0.1:pic_th=0.98 -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "--- frozen (freezedetect n=-60dB d>=0.5):"; ffmpeg -v info -i $V -vf freezedetect=n=-60dB:d=0.5 -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" | paste - - - || echo none
echo "--- loudness:"; ffmpeg -v info -i $V -af ebur128=peak=true -f null - 2>&1 | grep -A14 "Summary" | grep -E "I:|LRA:|Peak:"
echo "--- audio in the black after the decoy (3.02-3.40 s), from the encoded file:"; ffmpeg -v info -ss 3.02 -t 0.38 -i $V -af astats=measure_overall=Peak_level+RMS_level:measure_perchannel=none -f null - 2>&1 | grep -E "Peak level|RMS level"
echo "--- caption timing (ms late vs spoken onset; early must be 0):"; python3 src/qc_caps.py $K
