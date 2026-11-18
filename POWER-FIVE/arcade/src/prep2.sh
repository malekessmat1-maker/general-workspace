#!/usr/bin/env bash
# v2 site folder: pixel font, billboard sprite sheets of POWER edits (pixelated, 10 fps), full-res frames for the un-pixelate moment.
set -euo pipefail
S=/dev/shm/five-arcade2/site; P=../../POWER-LAUNCH-FILM/assets/portfolio; mkdir -p $S/hi assets/font
[ -f assets/font/PressStart2P-Regular.ttf ] || curl -sSL -o assets/font/PressStart2P-Regular.ttf "https://fonts.gstatic.com/s/pressstart2p/v16/e3t4euO8T-267oIAQAu6jDQyK0nS.ttf"
cp assets/font/PressStart2P-Regular.ttf $S/PS2P.ttf
# level-complex is cropped to 640x360@(260,40): drops the burned-in speaker name (top-left) and the backdrop sign (bottom-right)
LC="crop=640:360:260:40"
[ -f $S/sheet_rob.png ] || ffmpeg -v error -y -i $P/robert-edit.mp4 -vf "fps=10,scale=64:36:flags=area,eq=saturation=1.25:contrast=1.08,tile=12x10" -frames:v 1 $S/sheet_rob.png
[ -f $S/sheet_lc.png ] || ffmpeg -v error -y -i $P/level-complex.mp4 -vf "$LC,fps=10,scale=64:36:flags=area,eq=saturation=1.25:contrast=1.08,tile=12x10" -frames:v 1 $S/sheet_lc.png
[ -f $S/sheet_luke.png ] || ffmpeg -v error -y -i $P/luke-edit.mp4 -vf "fps=10,scale=30:54:flags=area,eq=saturation=1.25:contrast=1.08,tile=12x10" -frames:v 1 $S/sheet_luke.png
[ -f $S/hi/059.jpg ] || ffmpeg -v error -y -ss 0.3 -t 2 -i $P/level-complex.mp4 -vf "$LC,scale=1280:720:flags=lanczos,fps=30" -q:v 2 -start_number 0 $S/hi/%03d.jpg
ls $S $S/hi | wc -l
