#!/usr/bin/env bash
# QC for a deliverable: specs, loudness (EBU R128 integrated + true peak), black / freeze / silence scans.
set -euo pipefail
F="$1"; echo "== $F"
ffprobe -v error -show_entries format=duration,size,bit_rate:stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,sample_rate,channels -of compact "$F"
ffmpeg -hide_banner -nostats -i "$F" -map 0:a -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary" | grep -E "I:|LRA:|Peak:|dBFS" | sed 's/^ */  /'
echo "-- black (>=0.5 s, pix<0.06):"; ffmpeg -hide_banner -nostats -i "$F" -map 0:v -vf "blackdetect=d=0.5:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start:[0-9.]* black_end:[0-9.]* black_duration:[0-9.]*" || echo "  none"
echo "-- freeze (>=2.5 s, -60 dB):"; ffmpeg -hide_banner -nostats -i "$F" -map 0:v -vf "freezedetect=n=-60dB:d=2.5" -an -f null - 2>&1 | grep -o "freeze_start: [0-9.]*\|freeze_end: [0-9.]*" | paste - - || echo "  none"
echo "-- silence (>=1.0 s, -50 dB):"; ffmpeg -hide_banner -nostats -i "$F" -map 0:a -af "silencedetect=n=-50dB:d=1.0" -f null - 2>&1 | grep -o "silence_start: [0-9.]*\|silence_end: [0-9.]*" | paste - - || echo "  none"
