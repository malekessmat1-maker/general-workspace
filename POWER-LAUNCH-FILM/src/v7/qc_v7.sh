#!/usr/bin/env bash
# v7 QC: specs, loudness/true peak, black/freeze detection, contact sheets (whole film @2 fps, first 10 s @6 fps).
set -uo pipefail; cd "$(dirname "$0")/../.."
F=${1:-exports/preview/POWER-V7-PREVIEW.mp4}; CS=${2:-production/contact-sheets/v7-preview}; mkdir -p "$CS"
echo "== specs"; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels -show_entries format=duration -of compact "$F"
echo "== loudness"; ffmpeg -hide_banner -i "$F" -map 0:a -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary" | grep -E "I:|LRA:|Peak:"
echo "== blackdetect (>=0.25 s)"; ffmpeg -hide_banner -i "$F" -map 0:v -vf "blackdetect=d=0.25:pix_th=0.06" -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== single-frame black (pix_th 0.10, >= 1 frame)"; ffmpeg -hide_banner -i "$F" -map 0:v -vf "blackdetect=d=0.04:pix_th=0.10:pic_th=0.995" -f null - 2>&1 | grep -o "black_start.*" || echo "none"
echo "== freezedetect (static >= 2.0 s)"; ffmpeg -hide_banner -i "$F" -map 0:v -vf "freezedetect=n=0.003:d=2" -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" || echo "none"
echo "== freezedetect (static >= 1.0 s, info)"; ffmpeg -hide_banner -i "$F" -map 0:v -vf "freezedetect=n=0.003:d=1" -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" | paste - - - | head -20 || true
ffmpeg -v error -y -i "$F" -vf "fps=2,scale=320:-2,drawtext=text='%{pts\:hms}':fontcolor=yellow:fontsize=16:x=4:y=4:box=1:boxcolor=black@0.5,tile=10x8" "$CS/v7-2fps-%02d.jpg"
ffmpeg -v error -y -t 10 -i "$F" -vf "fps=6,scale=320:-2,drawtext=text='%{pts\:hms}':fontcolor=yellow:fontsize=16:x=4:y=4:box=1:boxcolor=black@0.5,tile=10x6" "$CS/v7-first10s-6fps-%02d.jpg"
ls "$CS"
