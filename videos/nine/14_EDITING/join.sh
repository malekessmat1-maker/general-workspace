#!/bin/bash
# join.sh NAME_v WAV: join finished picture parts with the sound, export, check (when the picture has not changed)
s=$1; w=$2; D=/home/user/nine/fin; Q=/home/user/nine/parts
ffmpeg -v error -y -f concat -safe 0 -i $Q/$s.txt -i $D/$w.wav -map 0:v -map 1:a -c:v libx264 -preset fast -b:v 14M -maxrate 20M -bufsize 28M -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -af alimiter=limit=0.82:level=false -c:a aac -aac_pns 0 -aac_tns 0 -b:a 256k -shortest -movflags +faststart $D/$s.mp4 || exit 1
echo "$s errors:[$(ffmpeg -v error -i $D/$s.mp4 -f null - 2>&1 | head -c 200)] $(ffprobe -v error -show_entries stream=width,height,duration -of csv=p=0 $D/$s.mp4 | tr '\n' ' ') $(du -h $D/$s.mp4 | cut -f1) $(ffmpeg -hide_banner -nostats -i $D/$s.mp4 -af ebur128=peak=true:framelog=quiet -vn -f null - 2>&1 | grep -E '^ +(I|Peak):' | tr -s ' ' | tr '\n' ' ')" | tee $D/$s.qc
