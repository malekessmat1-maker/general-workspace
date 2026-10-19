#!/usr/bin/env bash
# Verify a final MP4: specs, loudness + true peak, black / freeze / silence scans.  Usage: verify.sh <video.mp4>
set -uo pipefail
V="$1"
echo "== $V"
ffprobe -v error -show_entries stream=codec_name,profile,level,width,height,r_frame_rate,pix_fmt,bit_rate,sample_rate,channels -show_entries format=duration,size,bit_rate -of compact "$V"
echo "-- loudness"; ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary | grep -E "I:|LRA:|Peak:" | tr -s ' ' | tr '\n' ' '; echo
echo "-- black (>=0.08s, pix<0.08)"; ffmpeg -hide_banner -nostats -i "$V" -vf "blackdetect=d=0.08:pix_th=0.08" -an -f null - 2>&1 | grep -o "black_start.*" | tr '\n' ';' ; echo
echo "-- freeze (>=1.0s)"; ffmpeg -hide_banner -nostats -i "$V" -vf "freezedetect=n=0.002:d=1.0" -an -f null - 2>&1 | grep -oE "freeze_(start|duration|end): [0-9.]*" | tr '\n' ' '; echo
echo "-- silence (<-50dB, >=0.25s)"; ffmpeg -hide_banner -nostats -i "$V" -af "silencedetect=n=-50dB:d=0.25" -vn -f null - 2>&1 | grep -oE "silence_(start|end): [0-9.]*" | tr '\n' ' '; echo
