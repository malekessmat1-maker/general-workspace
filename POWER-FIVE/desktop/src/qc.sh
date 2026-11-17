#!/usr/bin/env bash
# QC: duration/size, loudness + true peak (ebur128), freezedetect/blackdetect, 1 fps contact sheet, 5 fps sheet of a busy window ($2 = start s, default 5).
F=$1; S=${2:-5}; O=$(dirname "$0")/../production/progress; mkdir -p $O
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of default=nw=1 "$F" | tr '\n' ' '; echo
ffmpeg -nostats -i "$F" -filter_complex "[0:a]ebur128=peak=true[a]" -map "[a]" -f null - 2>&1 | grep -E "^\s+(I:|Peak:|LRA:)" | tr -s ' ' | tr '\n' ' '; echo
echo "freeze(>0.5s)/black:"; ffmpeg -nostats -i "$F" -vf "freezedetect=n=0.001:d=0.5,blackdetect=d=0.2:pix_th=0.06" -an -f null - 2>&1 | grep -E "freeze_(start|duration)|black_start" | sed 's/.*\] //' | tr '\n' ' '; echo
ffmpeg -v error -y -i "$F" -vf "fps=1,scale=480:-1,tile=6x6" -frames:v 1 -q:v 3 $O/sheet_1fps.jpg
ffmpeg -v error -y -ss $S -t 6 -i "$F" -vf "fps=5,scale=480:-1,tile=6x5" -frames:v 1 -q:v 3 $O/sheet_5fps.jpg
