#!/bin/bash
# QC: duration/size, ebur128 loudness + true peak, freeze/black detection, contact sheets, proof stills. usage: qc.sh <export.mp4> <busiest-6s start>
F=$1; S=${2:-18}; P="$(dirname "$0")/../production/progress"; mkdir -p "$P"
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of default=nw=1 "$F" | tr '\n' ' '; echo
ffmpeg -nostats -i "$F" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|LRA|Peak):" | tr -s ' ' | tr '\n' ' '; echo
ffmpeg -nostats -i "$F" -vf "freezedetect=n=0.003:d=0.8,blackdetect=d=0.3:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_start|freeze_duration|black_start" | sed 's/.*\] //'
ffmpeg -v error -y -i "$F" -vf "fps=1,scale=480:-1,tile=8x5" -frames:v 1 -q:v 3 "$P/sheet-1fps.jpg"
ffmpeg -v error -y -ss $S -t 6 -i "$F" -vf "fps=5,scale=480:-1,tile=6x5" -frames:v 1 -q:v 3 "$P/sheet-5fps.jpg"
