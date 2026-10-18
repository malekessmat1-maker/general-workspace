#!/usr/bin/env bash
# LEVEL ONE v3 (24 fps) — cut + grade the Mixkit stock (Free licence, see CREDITS.md) into assets/stock/.
# One look for all real footage: slightly lifted blacks, teal shadows, warm highlights, gentle vignette. Grain is added globally in the comp.
# The green-screen monitor (51602) is cropped right of the person, keyed to VP9+alpha (the NLE UI is composited behind it in the comp),
# and its screen corners are tracked per frame by scripts/track_screen.py.
set -euo pipefail
cd "$(dirname "$0")/.."
S=_src/mixkit1080; O=assets/stock3; mkdir -p $O renders/stock3
GRADE="eq=contrast=1.06:brightness=-0.015:saturation=0.82,colorbalance=rs=-0.05:gs=-0.005:bs=0.055:rm=0.0:gm=0.0:bm=0.0:rh=0.06:gh=0.02:bh=-0.05,curves=master='0/0.025 0.5/0.48 1/0.94',vignette=PI/4.6"
V="-c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -an -movflags +faststart"
cut() { # name src start dur [extra filters before grade]
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$S/$2.mp4" -vf "${5:+$5,}scale=1920:1080:flags=lanczos,$GRADE,fps=24" $V "$O/$1.mp4"; }
[ "${MON_ONLY:-}" = 1 ] || {
cut r1-typing   51609 2.0  2.55 "setpts=PTS/1.12"
cut r3-mug      818   7.0  1.2
cut r5-phone    41638 0.6  2.4 "crop=1280:720:620:300"
cut r4-mouse    43539 5.0  1.2
cut r8-hand     51615 4.4  1.8
cut r10-bin     39846 1.0  0.9
cut r11-steam   808   2.0  0.8
cut r6-pixels   3829  6.0  1.0 "crop=1080:608:0:640"
cut r12-city    40654 2.0  2.2 "crop=1080:608:0:560,eq=gamma=1.35:brightness=0.02,colorbalance=rm=0.06:bm=-0.04"
ffmpeg -v error -y -i $O/r6-pixels.mp4 -vf reverse $V $O/r7-pixels-rev.mp4
}
# monitor: crop away the person on the right (x<1536), key the green, grade, VP9 with alpha
MON="crop=1536:864:0:96,scale=1920:1080:flags=lanczos"
KEY="colorkey=color=0x2a861c:similarity=0.16:blend=0.08"
mon() { # name start dur [reverse]
  local pre="$MON"; [ "${4:-}" = rev ] && pre="$MON,reverse"; [ -n "${5:-}" ] && pre="$pre,setpts=PTS/$5"
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$S/51602.mp4" -vf "$pre,fps=24,$GRADE,format=rgba,$KEY,format=yuva420p" -c:v libvpx-vp9 -b:v 7M -pix_fmt yuva420p -auto-alt-ref 0 -an "$O/$1.webm"
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$S/51602.mp4" -vf "$pre,fps=24" -c:v libx264 -crf 18 -pix_fmt yuv420p -an "renders/stock3/$1-track.mp4"
}
mon monA 9.6  2.45
mon monE 7.6  1.65
mon monB 9.25 2.8 rev 0.88
mon monC 8.0  1.1
mon monD 9.8  2.25
echo "stock ready"; ls -la $O
