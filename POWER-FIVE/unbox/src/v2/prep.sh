#!/bin/bash
# Extracts the portfolio frames the film plays on the glass slabs and the hook strip into the RAM disk.
# level-complex: only the frontal talking shot, the wing shot and the watch macro, cropped clear of the burned-in name (top-left) and never the side angle with the backdrop sign; no flash frames.
set -e
P=/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio; O=/dev/shm/five-unbox2/site/clips; mkdir -p $O/lc $O/luke $O/hooks
ffmpeg -v error -y -i $P/level-complex.mp4 -vf "select='between(n,8,66)+between(n,102,128)+between(n,258,279)',crop=1100:619:160:86,scale=640:360" -vsync 0 -q:v 3 -start_number 0 $O/lc/%03d.jpg
ffmpeg -v error -y -i $P/luke-edit.mp4 -vf "select='between(n,6,196)',crop=660:1174:30:60,scale=360:640" -vsync 0 -q:v 3 -start_number 0 $O/luke/%03d.jpg
h() { ffmpeg -v error -y -ss $2 -i $P/$1.mp4 -frames:v 1 -vf "$3,scale=480:300" -q:v 2 $O/hooks/$4.jpg; }
h level-complex 1.0 "crop=960:600:240:90" 0
h luke-edit 2.0 "crop=720:450:0:100" 1
h level-complex 3.6 "crop=960:600:200:60" 2
h luke-edit 8.0 "crop=720:450:0:560" 3
h level-complex 9.0 "crop=960:600:200:60" 4
h luke-edit 5.0 "crop=720:450:0:120" 5
for d in lc luke hooks; do echo "$d $(ls $O/$d | wc -l)"; done
