#!/usr/bin/env bash
# QC for an export: contact sheets (2 fps whole film; 6 fps around raw->edit and the logo), black-frame scan, loudness.
set -euo pipefail
F=${1:-16x9}; V=exports/POWER-LAUNCH-$F.mp4; O=/dev/shm/pw/qc/$F; mkdir -p $O
if [ "$F" = 16x9 ]; then S=384:216; T2=8x9; else S=216:384; T2=12x6; fi
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration -show_entries format=duration,size -of compact $V
ffmpeg -v error -y -i $V -vf "fps=2,scale=$S,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=$T2" -frames:v 1 $O/sheet-2fps.jpg
ffmpeg -v error -y -ss 8.4 -t 8.0 -i $V -vf "fps=6,scale=$S,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=8x6" -frames:v 1 $O/sheet-6fps-edit.jpg
ffmpeg -v error -y -ss 26.6 -t 6.8 -i $V -vf "fps=6,scale=$S,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=8x6" -frames:v 1 $O/sheet-6fps-logo.jpg
echo "--- black frames (blackdetect d>=0.05 pic_th=0.98):"; ffmpeg -v info -i $V -vf blackdetect=d=0.05:pic_th=0.98 -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "--- loudness:"; ffmpeg -v info -i $V -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary" | grep -E "I:|LRA:|Peak:"
