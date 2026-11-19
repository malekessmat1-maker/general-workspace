#!/bin/bash
# MISSION QC: duration/size, loudness and true peak, freeze/black detection, contact sheets, proof stills.
cd "$(dirname "$0")"; F=../exports/POWER-MISSION-16x9.mp4; P=../production/progress; mkdir -p $P
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of default=nw=1 $F | tr '\n' ' '; echo
ffmpeg -nostats -i $F -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+I:|Peak:" | tail -2
ffmpeg -nostats -i $F -vf "freezedetect=n=0.003:d=1.0,blackdetect=d=0.2:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_|black_start" ; echo "(freeze/black lines above, if any)"
ffmpeg -v error -y -i $F -vf "fps=1,scale=480:-1,tile=8x5" -frames:v 1 -q:v 3 $P/sheet-1fps.jpg
ffmpeg -v error -y -ss 13.3 -t 6 -i $F -vf "fps=5,scale=480:-1,tile=6x5" -frames:v 1 -q:v 3 $P/sheet-5fps-missions.jpg
i=1; for t in 2.6 5.6 9.6 12.6 15.0 17.2 21.3 25.3 27.6 31.6 34.6 38.4; do ffmpeg -v error -y -ss $t -i $F -frames:v 1 -q:v 2 $P/still-$(printf %02d $i).jpg; i=$((i+1)); done; ls $P
