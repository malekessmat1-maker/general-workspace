#!/usr/bin/env bash
# Builds every footage asset the film uses from the shared pack (../_footage) into assets/footage + assets/posters.
# Usage: bash scripts/prep_footage.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$HERE/../_footage"
OUT="$HERE/assets/footage"; POS="$HERE/assets/posters"
mkdir -p "$OUT" "$POS"
ENC=(-an -c:v libx264 -preset slow -crf 20 -g 30 -keyint_min 30 -pix_fmt yuv420p -r 30 -movflags +faststart)

# L0 + L3: raw clip (already 0.5x slow-mo), ping-pong so it never runs out -> 4.8 s
ffmpeg -v error -y -i "$SRC/f00-raw-slow.mp4" -filter_complex \
  "[0:v]fps=30,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v];[v]trim=0:4.8,setpts=PTS-STARTPTS" "${ENC[@]}" "$OUT/raw.mp4"

# L1: caption clip, source 0 -> 3.95 s (FINDING CLIENTS / THE HARDEST / PART OF SALES / FINDING CLIENTS), then hold the last
# FINDING CLIENTS frame so the D we dive into never changes under the camera -> 5.0 s
ffmpeg -v error -y -i "$SRC/f04-askedit.mp4" -vf "fps=30,trim=0:3.95,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1.05" \
  "${ENC[@]}" "$OUT/captions.mp4"

# L2: neon caption look on the motion card, 0.77x -> 4.42 s
ffmpeg -v error -y -i "$SRC/f09-neon.mp4" -vf "setpts=1.3*PTS,fps=30" "${ENC[@]}" "$OUT/neon.mp4"

# L3: the ERA grade, motion-interpolated to 0.5x (matches the raw clip's slow-mo), ping-pong -> 4.8 s
ffmpeg -v error -y -i "$SRC/f01-graded.mp4" -filter_complex \
  "[0:v]minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:vsbmc=1,setpts=2*PTS,fps=30,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v];[v]trim=0:4.8,setpts=PTS-STARTPTS" \
  "${ENC[@]}" "$OUT/graded.mp4"

# L4: formats. 9:16 (cream motion edit, before its hard cut at ~2.3 s), 16:9 (counter look, after the blue wipe), 1:1 (mono look, square crop)
ffmpeg -v error -y -i "$SRC/f07-tiktok.mp4" -vf "trim=0:1.95,setpts=1.5*(PTS-STARTPTS),fps=30,tpad=stop_mode=clone:stop_duration=2.0" "${ENC[@]}" "$OUT/vertical.mp4"
ffmpeg -v error -y -i "$SRC/f07-youtube.mp4" -vf "trim=0.45:2.15,setpts=1.6*(PTS-STARTPTS),fps=30,tpad=stop_mode=clone:stop_duration=2.1" "${ENC[@]}" "$OUT/wide.mp4"
ffmpeg -v error -y -i "$SRC/f10-mono.mp4" -vf "crop=534:534:213:0,setpts=1.5*PTS,fps=30,tpad=stop_mode=clone:stop_duration=0.4" "${ENC[@]}" "$OUT/square.mp4"

# posters: the frame each clip shows when its window closes (the pull-out flies back past these stills)
poster() { ffmpeg -v error -y -ss "$2" -i "$OUT/$1.mp4" -frames:v 1 -q:v 3 "$POS/$1.jpg"; }
poster raw 3.5; poster captions 4.6; poster neon 4.3; poster graded 4.5; poster vertical 4.5; poster wide 4.5; poster square 4.5
cp "$POS/raw.jpg" "$POS/raw-start.jpg"; ffmpeg -v error -y -ss 0 -i "$OUT/raw.mp4" -frames:v 1 -q:v 3 "$POS/raw-start.jpg"
ffmpeg -v error -y -ss 4.5 -i "$OUT/raw.mp4" -frames:v 1 -q:v 3 "$POS/raw-l3.jpg"

# timeline thumbnails (L5)
i=0
for spec in "f03-looks.mp4 0.6" "f09-neon.mp4 2.8" "f10-mono.mp4 2.4" "f01-graded.mp4 0.5" "f07-youtube.mp4 2.0" "f03-looks.mp4 4.9" "f04-askedit.mp4 0.5" "f02-rawwipe.mp4 2.9"; do
  set -- $spec
  ffmpeg -v error -y -ss "$2" -i "$SRC/$1" -frames:v 1 -vf "scale=-2:120" -q:v 4 "$POS/thumb$i.jpg"; i=$((i+1))
done
ls -la "$OUT" "$POS"
for f in "$OUT"/*.mp4; do echo "$(basename "$f") $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
ffmpeg -v error -y -i "$POS/captions.jpg" -vf "scale=1100:-2,boxblur=24:2,eq=brightness=-0.12:saturation=0.8,scale=1102:1102" -q:v 4 "$POS/captions-ext.jpg"
