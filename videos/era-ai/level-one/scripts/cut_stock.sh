#!/usr/bin/env bash
# LEVEL ONE v2 — cut + grade the Mixkit stock (Free licence, see CREDITS.md) into assets/stock/.
# One look for all real footage: slightly lifted blacks, teal shadows, warm highlights, gentle vignette. Grain is added globally in the comp.
# The green-screen monitor (51602) is cropped right of the person, keyed to VP9+alpha (the NLE UI is composited behind it in the comp),
# and its screen corners are tracked per frame by scripts/track_screen.py.
set -euo pipefail
cd "$(dirname "$0")/.."
S=_src/mixkit1080; O=assets/stock; mkdir -p $O renders/stock
GRADE="eq=contrast=1.06:brightness=-0.015:saturation=0.82,colorbalance=rs=-0.05:gs=-0.005:bs=0.055:rm=0.0:gm=0.0:bm=0.0:rh=0.06:gh=0.02:bh=-0.05,curves=master='0/0.025 0.5/0.48 1/0.94',vignette=PI/4.6"
V="-c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -an -movflags +faststart"
cut() { # name src start dur [extra filters before grade]
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$S/$2.mp4" -vf "${5:+$5,}scale=1920:1080:flags=lanczos,$GRADE,fps=30" $V "$O/$1.mp4"; }
[ "${MON_ONLY:-}" = 1 ] || {
cut r1-typing   51609 2.0  2.3 "setpts=PTS/1.12"
cut r3-mug      818   7.0  1.2
cut r4-mouse    43539 5.0  1.2
cut r8-hand     51615 4.4  1.8
cut r10-bin     39846 1.0  0.9
cut r11-steam   808   2.0  1.0
# macro pixels (vertical source): centre crop to 16:9
cut r6-pixels   3829  6.0  1.0 "crop=1080:608:0:640"
ffmpeg -v error -y -i $O/r6-pixels.mp4 -vf reverse $V $O/r7-pixels-rev.mp4
}
# monitor: crop away the person on the right (x<1536), key the green, grade, VP9 with alpha
MON="crop=1536:864:0:96,scale=1920:1080:flags=lanczos"
KEY="colorkey=color=0x2a861c:similarity=0.16:blend=0.08"
mon() { # name start dur [reverse]
  local pre="$MON"; [ "${4:-}" = rev ] && pre="$MON,reverse"; [ -n "${5:-}" ] && pre="$pre,setpts=PTS/$5"
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$S/51602.mp4" -vf "$pre,fps=30,$GRADE,format=rgba,$KEY,format=yuva420p" -c:v libvpx-vp9 -b:v 7M -pix_fmt yuva420p -auto-alt-ref 0 -an "$O/$1.webm"
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$S/51602.mp4" -vf "$pre,fps=30" -c:v libx264 -crf 18 -pix_fmt yuv420p -an "renders/stock/$1-track.mp4"
}
mon monA 10.0 2.0
mon monB 9.25 2.8 rev 0.88
mon monC 8.0  1.05
mon monD 9.2  2.85
echo "stock ready"; ls -la $O
