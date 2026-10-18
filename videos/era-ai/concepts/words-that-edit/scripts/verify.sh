#!/usr/bin/env bash
# Verifies a rendered MP4: specs, loudness/true peak, black + freeze scans, contact sheets.
# Usage: bash scripts/verify.sh <video.mp4> <outdir>
set -uo pipefail
V="$1"; O="$2"; mkdir -p "$O"
echo "== ffprobe"; ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,bit_rate,sample_rate,channels -show_entries format=duration,size,bit_rate -of default=nw=1 "$V"
echo "== loudness"; ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary | grep -E "I:|LRA:|Peak:"
echo "== blackdetect (>=0.1s, pix<0.06)"; ffmpeg -hide_banner -nostats -i "$V" -vf "blackdetect=d=0.1:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== freezedetect (>=1.5s)"; ffmpeg -hide_banner -nostats -i "$V" -vf "freezedetect=n=0.002:d=1.5" -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" || echo "none"
echo "== silence (< -50dB, >=0.3s)"; ffmpeg -hide_banner -nostats -i "$V" -af "silencedetect=n=-50dB:d=0.3" -vn -f null - 2>&1 | grep -o "silence_[a-z]*: [0-9.]*" || echo "none"
# 32-frame overview sheet (every 1 s) with timestamps
ffmpeg -v error -y -i "$V" -vf "fps=1,scale=480:-1,drawtext=text='%{pts\:hms}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=6x6" -frames:v 1 "$O/sheet-overview.jpg"
dense() { # name start dur fps cols rows
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$V" -vf "fps=$4,scale=480:-1,drawtext=text='%{eif\:t+$2\:d}.%{eif\:mod((t+$2)*100\,100)\:d\:2}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=$5x$6" -frames:v 1 "$O/sheet-$1.jpg"
}
dense captions 6.3 1.2 10 6 2
dense pop 9.9 1.2 10 6 2
dense fold 18.35 0.9 13.33 6 2
dense flip 28.3 1.2 10 6 2
dense cinematic 12.9 0.9 13.33 6 2
echo "sheets in $O"
