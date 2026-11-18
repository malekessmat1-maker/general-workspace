#!/bin/bash
# Extracts the portfolio frames (12 fps: the film is animated on twos) into the RAM disk. Only the front shots of the iman clips are used (the backdrop sign is in the side angle only).
set -e
P=/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio; O=/dev/shm/five-ransom/site/clips; mkdir -p $O
x() { mkdir -p $O/$1; ffmpeg -v error -y -ss $3 -t $4 -i $P/$2.mp4 -vf "fps=12,$5" -q:v 3 -start_number 0 $O/$1/%03d.jpg; }
x imanraw iman-raw 0.05 2.05 "scale=720:405"
x imanlux iman-luxury 0.80 2.00 "scale=720:405"
x robraw robert-raw 0.3 3.6 "scale=720:405"
x robedit robert-edit 0.6 3.6 "scale=720:405"
x lukeraw luke-raw 0.2 4.0 "scale=405:720"
x lukeedit luke-edit 0.2 4.0 "scale=405:720"
ls $O | while read d; do echo "\"$d\": $(ls $O/$d | wc -l),"; done
