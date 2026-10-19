#!/usr/bin/env bash
# Builds the film's footage from public-domain Internet Archive clips (see CREDITS in the film README).
# Output: film/assets/footage/{raw.mp4, edited.mp4 (1080x1920), edited_wide.mp4 (1920x1080)} and film/assets/stills/*.jpg
set -euo pipefail
cd "$(dirname "$0")/.."  # film folder; expects the downloaded sources in src/
SRC=src
OUT=assets
mkdir -p work "$OUT/footage" "$OUT/stills"
K="uvx --from kinocut kino"
GRADE="colorbalance=rs=0.08:bs=-0.08:rm=0.03:bm=-0.02:rh=-0.05:bh=0.07,eq=contrast=1.16:saturation=1.3:brightness=0.01"

# raw: an unedited, shaky, backlit ride (no faces)
ffmpeg -v error -y -ss 3.0 -t 8.0 -i $SRC/ss_a.mp4 -vf scale=1280:-2 -an -c:v libx264 -crf 18 -pix_fmt yuv420p "$OUT/footage/raw.mp4"

# edit shots: (source, start, length, slowdown)
SHOTS=("ss_a.mp4 4.0 1.2 1.5" "ss_b.mp4 13.0 1.0 1.4" "ss_c.mp4 2.2 1.0 1.5" "tagaytay.mp4 9.0 1.0 1.0" "sunrise.mp4 10.0 1.2 1.0")
i=0
for s in "${SHOTS[@]}"; do
  set -- $s
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$SRC/$1" -an -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30" -c:v libx264 -crf 14 -pix_fmt yuv420p work/cut$i.mp4
  if [[ $1 == ss_* ]]; then
    $K stabilize work/cut$i.mp4 -s 25 -z 3 -o work/stab$i.mp4 >/dev/null 2>&1
  else
    cp work/cut$i.mp4 work/stab$i.mp4
  fi
  ffmpeg -v error -y -i work/stab$i.mp4 -vf "$GRADE,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:vsbmc=1,setpts=$4*PTS,fps=30,unsharp=5:5:0.4" -c:v libx264 -crf 14 -pix_fmt yuv420p work/shot$i.mp4
  echo "file 'shot$i.mp4'" >> work/list.txt.tmp
  i=$((i + 1))
done
mv work/list.txt.tmp work/list.txt
ffmpeg -v error -y -f concat -safe 0 -i work/list.txt -c copy work/edit_wide.mp4
ffmpeg -v error -y -i work/edit_wide.mp4 -vf "vignette=PI/6" -c:v libx264 -crf 16 -pix_fmt yuv420p "$OUT/footage/edited_wide.mp4"
ffmpeg -v error -y -i work/edit_wide.mp4 -vf "crop=608:1080,scale=1080:1920:flags=lanczos,unsharp=5:5:0.5,vignette=PI/6" -c:v libx264 -crf 16 -pix_fmt yuv420p "$OUT/footage/edited.mp4"

# stills: grid thumbnails + the freeze frame
n=0
for s in "ss_a.mp4 7" "ss_a.mp4 22" "ss_b.mp4 8" "ss_c.mp4 3" "ss_d.mp4 2" "ss_d.mp4 9" "sunrise.mp4 3" "sunrise.mp4 20" "tagaytay.mp4 1" "tagaytay.mp4 5" "drone.mp4 10" "ss_a.mp4 34"; do
  set -- $s
  ffmpeg -v error -y -ss "$2" -i "$SRC/$1" -frames:v 1 -vf "scale=-2:640,crop=360:640" -q:v 4 "$OUT/stills/t$n.jpg"
  n=$((n + 1))
done
ffmpeg -v error -y -ss 7.0 -i $SRC/ss_a.mp4 -frames:v 1 -vf "scale=-2:1280,crop=720:1280" -q:v 3 "$OUT/stills/freeze.jpg"
rm -rf work
echo done
