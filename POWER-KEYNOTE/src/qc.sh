#!/bin/bash
# QC: duration/size, ebur128 loudness + true peak, freeze/black detection, contact sheets (1 fps; 5 fps of the reveal and of the bento grid), proof stills.
F=${1:-../exports/POWER-KEYNOTE-16x9.mp4}; P="$(dirname "$0")/../production/progress"; mkdir -p "$P"
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of default=nw=1 "$F" | tr '\n' ' '; echo
ffmpeg -nostats -i "$F" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|LRA|Peak):" | tr -s ' ' | tr '\n' ' '; echo
ffmpeg -nostats -i "$F" -vf "freezedetect=n=0.003:d=0.8,blackdetect=d=0.3:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_start|freeze_duration|black_start" | sed 's/.*\] //'
ffmpeg -v error -y -i "$F" -vf "fps=1,scale=480:-1,tile=8x6" -frames:v 1 -q:v 3 "$P/sheet-1fps.jpg"
ffmpeg -v error -y -ss 5.6 -t 4.8 -i "$F" -vf "fps=5,scale=640:-1,tile=6x4" -frames:v 1 -q:v 3 "$P/sheet-5fps-reveal.jpg"
ffmpeg -v error -y -ss 23.6 -t 4.8 -i "$F" -vf "fps=5,scale=640:-1,tile=6x4" -frames:v 1 -q:v 3 "$P/sheet-5fps-bento.jpg"
ffmpeg -v error -y -ss 39.8 -t 4.8 -i "$F" -vf "fps=5,scale=640:-1,tile=6x4" -frames:v 1 -q:v 3 "$P/sheet-5fps-onemorething.jpg"
i=1; for t in 1.0 5.6 8.8 11.9 16.4 18.0 20.6 22.1 26.9 31.0 34.6 37.6 39.7 41.6 42.5 46.0; do ffmpeg -v error -y -ss $t -i "$F" -frames:v 1 -q:v 2 "$P/still-$(printf %02d $i)-${t}s.jpg"; i=$((i+1)); done
