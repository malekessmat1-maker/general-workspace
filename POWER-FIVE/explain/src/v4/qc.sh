#!/bin/bash
# v4 QC: duration/size, loudness + true peak, freeze/black detection, contact sheets: 1 fps whole film, 5 fps of 0-6 s, 5 fps of the busiest 6 s.
cd "$(dirname "$0")/../.."; F=exports/POWER-EXPLAIN-16x9-v4.mp4; P=production/progress; mkdir -p $P
ffprobe -v 0 -show_entries format=duration,size -of default=nw=1 $F
ffmpeg -hide_banner -nostats -i $F -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|LRA:|Peak:" | tail -3
ffmpeg -hide_banner -nostats -i $F -vf "freezedetect=n=-55dB:d=0.5,blackdetect=d=0.3:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_|black_start" || echo "no freeze >0.5s, no black >0.3s"
ffmpeg -v 0 -y -i $F -vf "fps=1,scale=480:-2,tile=6x8" -frames:v 1 $P/v4_sheet_1fps.jpg
ffmpeg -v 0 -y -ss 0 -t 6 -i $F -vf "fps=5,scale=480:-2,tile=6x5" -frames:v 1 $P/v4_sheet_5fps_0-6s.jpg
ffmpeg -v 0 -y -ss ${1:-12.5} -t 6 -i $F -vf "fps=5,scale=480:-2,tile=6x5" -frames:v 1 $P/v4_sheet_5fps_busiest.jpg
