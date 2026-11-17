#!/usr/bin/env bash
# Extract the portfolio frames the desktop windows play (30 fps JPG) into /dev/shm/five-desktop/site/frames
set -euo pipefail
P=../../POWER-LAUNCH-FILM/assets/portfolio; S=/dev/shm/five-desktop/site; mkdir -p $S/frames/long $S/frames/vert $S/frames
# long-form: level-complex, full frame; the burned-in corner name is blurred in the window (film.html)
[ -f $S/frames/long/00300.jpg ] || ffmpeg -v error -y -i $P/level-complex.mp4 -vf "scale=1094:616,fps=30" -q:v 3 -start_number 0 $S/frames/long/%05d.jpg
[ -f $S/frames/vert/00300.jpg ] || ffmpeg -v error -y -i $P/luke-edit.mp4 -vf "scale=444:790,fps=30" -q:v 3 -start_number 0 $S/frames/vert/%05d.jpg
[ -f $S/frames/raw.jpg ] || ffmpeg -v error -y -ss 3 -i $P/iman-raw.mp4 -vf "crop=1085:610:0:62,scale=640:360,hue=s=0.35,eq=brightness=-0.05" -frames:v 1 -q:v 3 $S/frames/raw.jpg
cp ../../POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf $S/
ls $S/frames/long | wc -l; ls $S/frames/vert | wc -l
