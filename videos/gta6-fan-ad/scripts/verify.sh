#!/usr/bin/env bash
# Verifies a rendered MP4: specs, loudness/true peak, black + freeze + silence scans, contact sheets (exact-time stills).
# Usage: bash scripts/verify.sh <video.mp4> <outdir>
set -uo pipefail
V="$1"; O="$2"; mkdir -p "$O"
echo "== ffprobe"; ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,nb_frames,pix_fmt,bit_rate,sample_rate,channels -show_entries format=duration,size,bit_rate -of default=nw=1 "$V"
echo "== loudness"; ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary | grep -E "I:|LRA:|Peak:"
echo "== blackdetect (>=0.1s, pix<0.06)"; ffmpeg -hide_banner -nostats -i "$V" -vf "blackdetect=d=0.1:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== freezedetect (>=0.5s)"; ffmpeg -hide_banner -nostats -i "$V" -vf "freezedetect=n=0.003:d=0.5" -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" || echo "none"
echo "== silence (< -60dB, >=0.2s)"; ffmpeg -hide_banner -nostats -i "$V" -af "silencedetect=n=-60dB:d=0.2" -vn -f null - 2>&1 | grep -o "silence_[a-z]*: [0-9.]*" || echo "none"
sheet() { # name start end step cols
  local name=$1 a=$2 b=$3 st=$4 cols=$5 n=0
  rm -rf "$O/_f"; mkdir -p "$O/_f"
  for t in $(python3 -c "import numpy as np;print(' '.join(f'{x:.4f}' for x in np.arange($a,$b+1e-6,$st)))"); do
    n=$((n+1)); ffmpeg -v error -y -ss "$t" -i "$V" -frames:v 1 -vf "scale=480:-1,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf:text='$t':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.7" "$O/_f/$(printf %03d $n).jpg"
  done
  local rows=$(( (n + cols - 1) / cols ))
  ffmpeg -v error -y -i "$O/_f/%03d.jpg" -vf "tile=${cols}x${rows}" -frames:v 1 "$O/sheet-$name.jpg"
}
sheet every-0.5s 0 14.95 0.5 6
sheet slam 10.9 12.25 0.0417 6
sheet title 12.0 14.98 0.125 6
rm -rf "$O/_f"; echo "sheets in $O"
