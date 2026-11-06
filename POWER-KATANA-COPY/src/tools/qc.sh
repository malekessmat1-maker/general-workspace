#!/usr/bin/env bash
# QC: side-by-side contact sheet (reference inner screen | POWER) every 1 s, loudness, black frames.
set -euo pipefail
cd "$(dirname "$0")/../.."
REF=/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef/6e56741f-v24044gl0000db7s28fog65qj6v8cr60.mp4
OUT=exports/POWER-KATANA-COPY-16x9.mp4
W=/dev/shm/qc; rm -rf $W; mkdir -p $W
FONT=assets/fonts/JetBrainsMono-VF.ttf
ffmpeg -v error -i "$REF" -vf "crop=536:302:20:410,scale=320:180,fps=1" -frames:v 95 $W/r%03d.png
ffmpeg -v error -i "$OUT" -vf "scale=320:180,fps=1" -frames:v 95 $W/p%03d.png
for i in $(seq -f %03g 1 95); do
  s=$((10#$i - 1))
  ffmpeg -v error -y -i $W/r$i.png -i $W/p$i.png -filter_complex "[0][1]hstack,pad=652:196:6:14:black,drawtext=fontfile=$FONT:text='${s}s  ref | POWER':x=8:y=0:fontsize=13:fontcolor=yellow" $W/c$i.png
done
ffmpeg -v error -y -pattern_type glob -i "$W/c*.png" -vf "tile=4x24" -frames:v 1 -update 1 -q:v 4 production/compare.jpg
ffmpeg -v error -y -pattern_type glob -i "$W/c0[0-4]*.png" -vf "tile=4x12" -frames:v 1 -update 1 -q:v 4 $W/compare_a.jpg
ffmpeg -v error -y -pattern_type glob -i "$W/c0[5-9]*.png" -vf "tile=4x12" -frames:v 1 -update 1 -q:v 4 $W/compare_b.jpg
echo "== loudness"; ffmpeg -hide_banner -i "$OUT" -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True Peak|Input LRA"
echo "== black frames"; ffmpeg -hide_banner -i "$OUT" -vf "blackdetect=d=0.05:pic_th=0.98:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "== streams"; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate -show_entries format=duration -of compact "$OUT"
