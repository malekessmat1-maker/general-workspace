#!/usr/bin/env bash
# Verifies a rendered MP4: specs, loudness/true peak, black + freeze scans, contact sheets.
# Usage: bash scripts/verify.sh <video.mp4> <outdir>
set -uo pipefail
V="$1"; O="$2"; mkdir -p "$O"
echo "== ffprobe"; ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,bit_rate,sample_rate,channels,nb_frames -show_entries format=duration,size,bit_rate -of default=nw=1 "$V"
echo "== loudness"; ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary | grep -E "I:|LRA:|Peak:"
echo "== blackdetect (>=0.1s, pix<0.06)"; ffmpeg -hide_banner -nostats -i "$V" -vf "blackdetect=d=0.1:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== freezedetect (>=1.0s)"; ffmpeg -hide_banner -nostats -i "$V" -vf "freezedetect=n=0.002:d=1.0" -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" || echo "none"
# 30-frame overview sheet (every 1 s) with timestamps
ffmpeg -v error -y -i "$V" -vf "fps=1,scale=480:-1,drawtext=text='%{pts\:hms}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=6x5" -frames:v 1 "$O/sheet-overview.jpg"
dense() { # name start dur fps cols rows
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$V" -vf "fps=$4,scale=480:-1,drawtext=text='%{eif\:t+$2\:d}.%{eif\:mod((t+$2)*100\,100)\:d\:2}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=$5x$6" -frames:v 1 "$O/sheet-$1.jpg"
}
dense open 0 4.8 4 6 3
dense arrive 5.8 3.6 5 6 3
dense fill 9.0 6.0 3 6 3
dense crescendo 16.4 3.6 5 6 3
dense preview 19.3 4.2 5 6 3
dense logo 23.2 2.4 10 6 4
dense end 25.0 5.0 3.6 6 3
echo "sheets in $O"
