#!/usr/bin/env bash
# Verifies a rendered MP4: specs, loudness/true peak, black + freeze + silence scans, contact sheets (frame-accurate, select-based).
# Usage: bash scripts/verify.sh <video.mp4> <outdir>
set -uo pipefail
V="$1"; O="$2"; mkdir -p "$O"
echo "== ffprobe"; ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,bit_rate,sample_rate,channels -show_entries format=duration,size,bit_rate -of default=nw=1 "$V"
echo "== loudness"; ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary | grep -E "I:|LRA:|Peak:"
echo "== blackdetect (>=0.1s, pix<0.06)"; ffmpeg -hide_banner -nostats -i "$V" -vf "blackdetect=d=0.1:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== freezedetect (>=0.8s)"; ffmpeg -hide_banner -nostats -i "$V" -vf "freezedetect=n=0.003:d=0.8" -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" || echo "none"
echo "== silence (< -50dB, >=0.3s)"; ffmpeg -hide_banner -nostats -i "$V" -af "silencedetect=n=-50dB:d=0.3" -vn -f null - 2>&1 | grep -o "silence_[a-z]*: [0-9.]*" || echo "none"
sheet() { # name start end step cols  -> frames at exact times start, start+step, ...
  local name=$1 a=$2 b=$3 st=$4 cols=$5 list="" n=0
  rm -rf "$O/_f"; mkdir -p "$O/_f"
  for t in $(python3 -c "import numpy as np;print(' '.join(f'{x:.3f}' for x in np.arange($a,$b+1e-6,$st)))"); do
    n=$((n+1)); ffmpeg -v error -y -ss "$t" -i "$V" -frames:v 1 -vf "scale=480:-1,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf:text='$t':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.7" "$O/_f/$(printf %03d $n).jpg"
  done
  local rows=$(( (n + cols - 1) / cols ))
  ffmpeg -v error -y -i "$O/_f/%03d.jpg" -vf "tile=${cols}x${rows}" -frames:v 1 "$O/sheet-$name.jpg"
}
sheet overview 0.5 51.5 1.5 6
sheet open 0 10 0.5 7
sheet wall-spark 10 18.4 0.4 7
sheet transform-a 18 27 0.375 8
sheet transform-b 27 36 0.375 8
sheet climax 36 40.2 0.125 6
sheet twist 40 47.6 0.25 6
sheet end 47.5 52 0.3 6
rm -rf "$O/_f"; echo "sheets in $O"
