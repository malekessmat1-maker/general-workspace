#!/usr/bin/env bash
# QC for a rendered reel: format/fps/frames/duration, black frames, loudness/true peak,
# contact sheets (2 fps whole film + 10 fps around every scene transition) -> production/contact-sheets/
set -euo pipefail
cd "$(dirname "$0")/../.."
IN=${1:-exports/POWER-KINETIC-REEL-9x16-60fps.mp4}
TAG=${2:-main}
OUT=production/contact-sheets
mkdir -p "$OUT" /dev/shm/qc
echo "== ffprobe"
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,avg_frame_rate,nb_frames,bit_rate -of default=nw=1 "$IN"
ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bit_rate -of default=nw=1 "$IN"
ffprobe -v error -show_entries format=duration,bit_rate,size -of default=nw=1 "$IN"
echo "== decoded frame count"
ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of default=nw=1 "$IN"
echo "== black frames (blackdetect d>=1 frame, pix_th 0.06)"
ffmpeg -v info -i "$IN" -vf "blackdetect=d=0.016:pix_th=0.06:pic_th=0.98" -an -f null - 2>&1 | grep -E "black_start" || echo "none"
echo "== loudness"
ffmpeg -v info -i "$IN" -vn -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary:" | grep -E "I:|Peak:|LRA:"
echo "== contact sheets"
ffmpeg -v error -y -i "$IN" -vf "fps=2,scale=216:384,tile=10x9:padding=4:color=0x202020" -frames:v 1 "$OUT/${TAG}-whole-film-2fps.jpg"
for t in 5 10 16 22 28 34 40; do
  s=$(python3 -c "print($t-0.5)")
  ffmpeg -v error -y -ss "$s" -t 1.0 -i "$IN" -vf "fps=10,scale=270:480,drawtext=fontfile=assets/fonts/JetBrainsMono-VF.ttf:text='%{pts\:hms\:$s}':x=6:y=6:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6,tile=5x2:padding=4:color=0x202020" -frames:v 1 "$OUT/${TAG}-transition-${t}s-10fps.jpg"
done
ls -la "$OUT"
