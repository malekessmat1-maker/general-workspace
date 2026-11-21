#!/bin/bash
# Extracts the portfolio frames (30 fps) into the RAM disk. robert-raw/robert-edit and luke-raw/luke-edit are frame-synced raw/edit pairs.
# Neither pair shows the IAG MEDIA backdrop sign or a burned-in name (those are only in the iman side angles and level-complex, not used here).
set -e
P=/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio; O=/dev/shm/five-explain/site/clips
x() { mkdir -p $O/$1; ffmpeg -v error -y -ss $3 -i $P/$2.mp4 -frames:v $4 -vf "scale=$5:flags=lanczos" -q:v 3 -start_number 0 $O/$1/%03d.jpg; echo "$1 $(ls $O/$1 | wc -l)"; }
x rr robert-raw 0.6 200 1040:585
x re robert-edit 0.6 200 1040:585
x lr luke-raw 0.2 160 540:960
x le luke-edit 0.2 160 540:960
