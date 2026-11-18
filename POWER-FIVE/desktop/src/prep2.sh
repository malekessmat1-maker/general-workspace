#!/usr/bin/env bash
# v2 frames (30 fps JPG) into /dev/shm/five-desktop2/site/frames. Every iman clip is cropped so neither the burned-in speaker name nor the backdrop sign is ever in frame.
set -euo pipefail
P=../../POWER-LAUNCH-FILM/assets/portfolio; S=/dev/shm/five-desktop2/site; mkdir -p $S/frames/raw $S/frames/edit $S/frames/vert
[ -f $S/frames/raw/00359.jpg ] || ffmpeg -v error -y -i $P/iman-raw.mp4 -vf "crop=700:394:160:110,scale=900:506,eq=saturation=0.75:brightness=-0.04,fps=30" -q:v 3 -start_number 0 $S/frames/raw/%05d.jpg
[ -f $S/frames/edit/00359.jpg ] || ffmpeg -v error -y -i $P/level-complex.mp4 -vf "crop=640:360:260:40,scale=900:506,fps=30" -q:v 3 -start_number 0 $S/frames/edit/%05d.jpg
[ -f $S/frames/vert/00359.jpg ] || ffmpeg -v error -y -i $P/luke-edit.mp4 -vf "scale=444:790,fps=30" -q:v 3 -start_number 0 $S/frames/vert/%05d.jpg
cp ../../POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf $S/
ls $S/frames/raw | wc -l
