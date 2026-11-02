#!/usr/bin/env bash
# Scans + contact sheets for every final deliverable. Writes renders/verify/*.txt and *.jpg
set -uo pipefail
cd "$(dirname "$0")/.."; O=renders/verify; mkdir -p $O
for f in ERA_*.mp4; do scripts/verify.sh "$f" > "$O/${f%.mp4}.txt" 2>&1; done
V=ERA_Launch_Vertical_9x16_1080p.mp4; [ -f $V ] && { scripts/sheet.sh $V $O/vert-a.jpg 0 21 0.5 11 180; scripts/sheet.sh $V $O/vert-b.jpg 21 45 0.5 12 180; scripts/sheet.sh $V $O/vert-c.jpg 45 60 0.33 12 180; }
S=ERA_Launch_Square_1x1_1080p.mp4; [ -f $S ] && { scripts/sheet.sh $S $O/sq-a.jpg 0 30 0.5 12 200; scripts/sheet.sh $S $O/sq-b.jpg 30 60 0.5 12 200; }
T=ERA_Teaser_15s_16x9_1080p.mp4; [ -f $T ] && scripts/sheet.sh $T $O/teaser-h.jpg 0 15 0.25 10 240
TV=ERA_Teaser_15s_9x16_1080p.mp4; [ -f $TV ] && scripts/sheet.sh $TV $O/teaser-v.jpg 0 15 0.25 15 150
echo done
