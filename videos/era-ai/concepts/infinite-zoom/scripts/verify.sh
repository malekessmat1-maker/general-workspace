#!/usr/bin/env bash
# Verifies the rendered MP4: specs, loudness/true peak, black + freeze scans, contact sheets.
# Usage: bash scripts/verify.sh <video.mp4> <outdir>
set -uo pipefail
V="$1"; O="$2"; mkdir -p "$O"
echo "== ffprobe"; ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,nb_frames,pix_fmt,bit_rate,sample_rate,channels -show_entries format=duration,size,bit_rate -of default=nw=1 "$V"
echo "== loudness"; ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary | grep -E "I:|LRA:|Peak:"
echo "== blackdetect (>=0.1s, pix<0.06)"; ffmpeg -hide_banner -nostats -i "$V" -vf "blackdetect=d=0.1:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== freezedetect (>=1.0s)"; ffmpeg -hide_banner -nostats -i "$V" -vf "freezedetect=n=0.002:d=1.0" -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" || echo "none"
echo "== silence (< -50dB, >=0.3s)"; ffmpeg -hide_banner -nostats -i "$V" -af "silencedetect=n=-50dB:d=0.3" -vn -f null - 2>&1 | grep -o "silence_[a-z]*: [0-9.]*" || echo "none"
# 30-frame overview (every 1 s) with timestamps
ffmpeg -v error -y -i "$V" -vf "fps=1,scale=480:-1,drawtext=text='%{pts\:hms}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=6x5" -frames:v 1 "$O/sheet-overview.jpg"
dense() { # name start dur fps cols rows  (every frame at fps=30 -> proves the handoff is continuous)
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$V" -vf "fps=$4,scale=384:-1,drawtext=text='%{eif\:t+$2\:d}.%{eif\:mod((t+$2)*100\,100)\:d\:2}':x=6:y=6:fontsize=16:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=$5x$6" -frames:v 1 "$O/sheet-$1.jpg"
}
dense handoff-dot-captions 2.85 0.8 30 6 4      # L0 dot -> L1 captions, every frame
dense handoff-D-motion 6.2 0.8 30 6 4           # L1 D counter -> L2 motion card, every frame
dense handoff-sticker-colour 9.75 0.6 30 6 3    # L2 sticker -> L3 ring
dense handoff-swatch-phone 13.25 0.6 30 6 3     # L3 swatch -> L4 phone
dense handoff-playhead-timeline 16.75 0.6 30 6 3
dense pullout 19.9 2.2 15 6 6                   # rocket + AI landing + flip
echo "sheets in $O"
