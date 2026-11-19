#!/bin/bash
# The two stills of the photo message: the same moment raw and edited (level-complex: the burned-in speaker name is cropped off the top; front shot only, so the backdrop sign is never in frame).
set -e
P=/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio; O=/dev/shm/five-texts/site; mkdir -p $O
ffmpeg -v error -y -ss 2.10 -i $P/iman-raw.mp4 -frames:v 1 -vf "crop=1166:656:57:64,scale=800:450:flags=lanczos" -q:v 2 $O/raw.jpg
ffmpeg -v error -y -ss 2.10 -i $P/level-complex.mp4 -frames:v 1 -vf "crop=1166:656:57:64,scale=800:450:flags=lanczos" -q:v 2 $O/edit.jpg
