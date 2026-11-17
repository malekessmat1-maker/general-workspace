#!/usr/bin/env bash
# Site folder for the renderer: pixel font + POWER footage pixelated to 54x96 (15 fps) for the in-game "NOW PLAYING" inset.
set -euo pipefail
S=/dev/shm/five-arcade/site; mkdir -p $S/frames assets/font
[ -f assets/font/PressStart2P-Regular.ttf ] || curl -sSL -o assets/font/PressStart2P-Regular.ttf "https://fonts.gstatic.com/s/pressstart2p/v16/e3t4euO8T-267oIAQAu6jDQyK0nS.ttf"
cp assets/font/PressStart2P-Regular.ttf $S/PS2P.ttf
[ -f $S/frames/v044.png ] || ffmpeg -v error -y -ss 1.0 -t 3 -i ../../POWER-LAUNCH-FILM/assets/portfolio/luke-edit.mp4 -vf "fps=15,scale=54:96:flags=area,eq=saturation=1.3:contrast=1.1" -start_number 0 $S/frames/v%03d.png
ls $S/frames | wc -l
