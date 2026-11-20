#!/bin/bash
# MISSION QC: duration/size, loudness and true peak, freeze/black detection, contact sheets, proof stills.
cd "$(dirname "$0")"; F=../exports/POWER-MISSION-16x9-v2.mp4; P=../production/progress; mkdir -p $P
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of default=nw=1 $F | tr '\n' ' '; echo
ffmpeg -nostats -i $F -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+I:|Peak:" | tail -2
ffmpeg -nostats -i $F -vf "freezedetect=n=0.003:d=1.0,blackdetect=d=0.2:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_|black_start" ; echo "(freeze/black lines above, if any)"
ffmpeg -v error -y -i $F -vf "fps=1,scale=480:-1,tile=7x6" -frames:v 1 -q:v 3 $P/v2-sheet-1fps.jpg
ffmpeg -v error -y -ss 15.5 -t 6 -i $F -vf "fps=5,scale=480:-1,tile=6x5" -frames:v 1 -q:v 3 $P/v2-sheet-5fps-missions.jpg
i=1; for t in 1.5 3.9 6.9 7.6 9.6 11.6 13.6 16.9 19.2 21.5 23.5 26.2 28.4 30.9 33.9 38.0 41.0; do ffmpeg -v error -y -ss $t -i $F -frames:v 1 -q:v 2 $P/v2-still-$(printf %02d $i).jpg; i=$((i+1)); done; ls $P
