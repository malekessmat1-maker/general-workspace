#!/usr/bin/env bash
# Verifies a rendered MP4: specs, loudness/true peak, black + freeze + silence scans, contact sheets (frame-accurate, select-based).
# Usage (LEVEL ONE): bash scripts/verify.sh <video.mp4> <outdir>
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
if [ "${V3:-}" = 1 ]; then   # v3 (76.45 s)
sheet overview 0.5 76.0 1.5 8
sheet desk 0.5 15.5 0.375 8
sheet brace 12.8 14.6 0.0834 6
sheet awe 15.4 23.0 0.25 6
sheet abilities 26.0 52.0 0.75 6
sheet return 56.5 62.62 0.1667 6
sheet twist 62.3 71.0 0.1667 8
sheet end 70.5 76.4 0.25 6
rm -rf "$O/_f"; echo "sheets in $O"; exit 0
fi
sheet overview 0.5 61.5 1.5 7
sheet pull 6.5 11.75 0.25 6
sheet whereami 11.5 16.25 0.25 5
sheet ability2 22.0 26.0 0.25 6
sheet ability4 29.0 33.2 0.2 6
sheet boss 41.0 47.6 0.3 6
sheet exit 49.0 55.2 0.3 6
sheet end 55.0 62.0 0.35 5
rm -rf "$O/_f"; echo "sheets in $O"
