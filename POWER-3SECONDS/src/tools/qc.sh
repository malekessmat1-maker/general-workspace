#!/usr/bin/env bash
# QC for an export: format, contact sheets (2 fps whole film; 6 fps hook 0-8 s and the logo 28-35 s) -> production/progress/,
# black-frame scan, loudness / true peak.   usage: bash src/tools/qc.sh 16x9|9x16
set -euo pipefail
cd "$(dirname "$0")/../.."
F=${1:-16x9}; V=exports/POWER-3SECONDS-$F.mp4; O=production/progress
if [ "$F" = 16x9 ]; then S=320:180; T2=7x10; T6=8x6; else S=180:320; T2=14x5; T6=12x4; fi
TXT="drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.6"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of compact $V
ffmpeg -v error -y -i $V -vf "fps=2,scale=$S,$TXT,tile=$T2" -frames:v 1 $O/QC-$F-2fps.jpg
ffmpeg -v error -y -ss 0 -t 8 -i $V -vf "fps=6,scale=$S,$TXT,tile=$T6" -frames:v 1 $O/QC-$F-6fps-hook.jpg
ffmpeg -v error -y -ss 28 -t 7 -i $V -vf "fps=6,scale=$S,$TXT,tile=$T6" -frames:v 1 $O/QC-$F-6fps-logo.jpg
echo "--- black frames (blackdetect d>=0.1 s, pix_th 0.10, pic_th 0.98):"; ffmpeg -v info -i $V -vf blackdetect=d=0.1:pix_th=0.10:pic_th=0.98 -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "--- loudness:"; ffmpeg -v info -i $V -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary" | grep -E "I:|LRA:|Peak:"
