#!/usr/bin/env bash
# v7: client-supplied Casey Neistat vlog excerpts (private reference film only; NOT licensed - see LICENSE-REGISTER.csv C7xx).
# 640x360 sources -> 1280x720 lanczos upscale + light unsharp, 24 fps, short excerpts only. Stills for calendar/wall tiles.
set -euo pipefail; cd "$(dirname "$0")/../.."
U=/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef
C1=$U/58dd412d-videoplayback_1.mp4; C2=$U/ea8dce54-videoplayback_2.mp4
O=assets/v7/client; mkdir -p "$O" assets/v7/stills
x() { ffmpeg -v error -y -ss "$2" -t "$3" -i "$1" -an -vf "fps=24,scale=1280:720:flags=lanczos,unsharp=5:5:0.6" -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p "$O/$4.mp4"
      ffmpeg -v error -y -ss 0.8 -i "$O/$4.mp4" -frames:v 1 -vf scale=480:-2 -q:v 5 "assets/v7/stills/$4.jpg"; }
x $C1 3.0 3 cz01; x $C1 24.0 3 cz02; x $C1 48.5 3 cz03; x $C1 135.0 3 cz04; x $C1 150.0 3 cz05; x $C1 249.0 4 cz06
x $C1 314.0 4 cz07; x $C1 363.0 3 cz08; x $C2 21.5 3 cz09; x $C2 72.0 3 cz10; x $C2 88.0 3 cz11; x $C2 156.0 3 cz12
ffmpeg -v error -y -ss 102.5 -i $C2 -frames:v 1 -vf "scale=480:-2" -q:v 4 assets/v7/stills/cz13.jpg   # his own "VLOG_001" title card
du -sh "$O"
