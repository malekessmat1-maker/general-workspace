#!/bin/bash
# v2: extracts the portfolio frames the flashes use into the RAM disk. Only the opening wide of iman-raw / iman-luxury is used (the backdrop sign is not in that shot).
set -e
P=/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio; O=/dev/shm/five-receipt2/site/clips; mkdir -p $O
x() { mkdir -p $O/$1; ffmpeg -v error -y -ss $3 -t $4 -i $P/$2.mp4 -vf "fps=$5${6:+,$6}" -q:v 3 -start_number 0 $O/$1/%03d.jpg; }
x raw30 iman-raw 0.2 2.0 30
x lux30 iman-luxury 1.2 1.3 30
x luke30 luke-edit 2.3 1.4 30 "crop=720:405:0:30"
x lc30 level-complex 9.4 0.45 30 "crop=1088:612:192:108"
x sb30 stream-bg 2.0 1.0 30 "crop=540:304:0:330"
ls $O | while read d; do echo "$d $(ls $O/$d | wc -l)"; done
