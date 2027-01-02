#!/usr/bin/env bash
# Builds the end-to-end probe's synthetic clips: spoken lines (espeak-ng) over a plain coloured card, 1280x720, H.264/AAC.
# No real person, no customer media. Usage: make-fixtures.sh OUT_DIR
set -euo pipefail
out="${1:?output dir}"; mkdir -p "$out"
lines=(
  "Here is the one thing nobody tells you about growing a channel."
  "Most people post every day and still get zero views."
  "The reason is simple: the first three seconds decide everything."
  "So open with the payoff, then explain how you got there."
  "Try it on your next five videos and watch your retention climb."
)
colors=(0x1d3557 0x2a9d8f 0xe76f51 0x264653 0x6d597a)
for i in "${!lines[@]}"; do
  n=$((i + 1))
  espeak-ng -s 155 -w "$out/line-$n.wav" "${lines[$i]}"
  ffmpeg -v error -y -f lavfi -i "color=c=${colors[$i]}:s=1280x720:r=30" -i "$out/line-$n.wav" \
    -vf "drawtext=text='Probe clip $n':fontcolor=white:fontsize=64:x=(w-text_w)/2:y=(h-text_h)/2" \
    -shortest -c:v libx264 -pix_fmt yuv420p -preset veryfast -c:a aac -b:a 128k -movflags +faststart "$out/clip-$n.mp4"
  rm -f "$out/line-$n.wav"
done
ls -la "$out"
