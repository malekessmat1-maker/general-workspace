#!/usr/bin/env bash
# Cuts and crops real ERA footage from source/ERA_Launch_1080p.mp4 into assets/footage/ (muted H.264, 30 fps).
# Crop rects are in source pixels (1920x1080): W:H:X:Y. Usage: bash scripts/cut_footage.sh
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=source/ERA_Launch_1080p.mp4
OUT=assets/footage
mkdir -p "$OUT"
V="-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 30 -an -movflags +faststart -threads 2"
cut() { # name start dur crop scaleW
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$SRC" -vf "crop=$4,scale=$5:-2:flags=lanczos,setsar=1" $V "$OUT/$1.mp4"
  echo "$1 <- $2 +$3s crop=$4"
}
cut f01-graded     36.25 1.30 1620:911:300:0     1280   # full-frame talking head, before lower-third/sticker
cut f02-rawwipe    16.40 3.05 1252:704:333:258   1280   # raw card -> before/after wipe ("You can open Google, LinkedIn, YouTube")
cut f03-looks      55.80 5.30 1187:655:365:256   1280   # one clip, four looks (minimal/cinematic/high-energy/premium)
cut f04-askedit    69.60 6.20 1095:604:100:296   1280   # caption style before/after chat edit
cut f05-dna        49.60 5.30 1510:760:290:240   1280   # ERA DNA helix + Malek Essmat profile
cut f06-stack      31.00 4.40 760:830:1020:160   720    # zero-keyframes exploded card stack
cut f07-youtube    78.90 2.60 760:428:90:380     960    # 16:9 platform crop
cut f07-tiktok     78.90 2.60 359:639:910:292    540    # 9:16 platform crop
cut f07-instagram  78.90 2.60 489:613:1340:311   600    # 4:5 platform crop
cut f09-neon       62.30 3.40 1050:584:100:296   960    # neon caption template
cut f10-mono       65.80 3.00 1050:584:100:296   960    # mono / grotesk captions on Malek
# smooth 0.5x slow-motion (motion-interpolated) for the cold open and the timeline proof
slow() { # name start dur crop scaleW
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$SRC" -vf "crop=$4,scale=$5:-2:flags=lanczos,setsar=1,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,setpts=2.0*PTS,fps=30" $V "$OUT/$1.mp4"
  echo "$1 <- $2 +$3s crop=$4 (0.5x interpolated)"
}
slow f00-raw-slow   16.25 1.70 1252:704:333:258   1280   # RAW . UNEDITED talking head (cold open)
# constant-speed versions (baked so the real caption-style changes land on beats)
fast() { # name start dur crop scaleW factor
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$SRC" -vf "crop=$4,scale=$5:-2:flags=lanczos,setsar=1,setpts=PTS/$6,fps=30" $V "$OUT/$1.mp4"
  echo "$1 <- $2 +$3s crop=$4 (x$6)"
}
fast f03-looks-x15  56.30 4.50 1187:655:365:256   1280 1.5   # looks cycle: minimal 0.49s / cinematic / high-energy 1.40s / premium 2.36s
fast f04-ask-x125   72.00 3.80 1095:604:100:296   1280 1.25  # PART OF SALES / FINDING CLIENTS -> restyled "Finding clients" at 1.60s
# 0.4x interpolated timeline (ends before the source's own "It was edited by ERA." overlay at ~94.75)
ffmpeg -v error -y -ss 93.80 -t 0.92 -i "$SRC" -vf "crop=1700:550:110:250,scale=1280:-2:flags=lanczos,setsar=1,minterpolate=fps=75:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,setpts=2.5*PTS,fps=30" $V "$OUT/f08-timeline.mp4"
echo "f08-timeline <- 93.80 +0.92s (0.4x interpolated)"
