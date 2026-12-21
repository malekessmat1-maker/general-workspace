#!/bin/bash
# queue.sh "film end music offset" ...  : render one after another
cd "$(dirname "$0")"
for job in "$@"; do set -- $job; while pgrep -f "render.sh" >/dev/null; do sleep 5; done; ./render.sh $1 $2 $3 $4 > /home/user/supakoto/out/$1.log 2>&1; cp /home/user/supakoto/out/$1/final.mp4 /home/user/general-workspace/videos/supakoto/exports/SUPAKOTO_$1_16x9.mp4; done
