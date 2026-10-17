#!/usr/bin/env bash
# Transcodes the shared pack (../_footage) into assets/footage: H.264, short GOP for seeking, no audio.
set -euo pipefail
cd "$(dirname "$0")/.."
S=../_footage; O=assets/footage; P=assets/posters; mkdir -p $O $P
enc() { ffmpeg -v error -y "$@" -an -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -g 10 -movflags +faststart; }
# f00 ping-pong loop for the V1 clip block (small) — 3 x (fwd+rev) ~ 20 s
ffmpeg -v error -y -i $S/f00-raw-slow.mp4 -filter_complex "[0]scale=512:288,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[o]" -map "[o]" -an -c:v libx264 -crf 18 -pix_fmt yuv420p renders/f00-pp.mp4
enc -stream_loop 2 -i renders/f00-pp.mp4 $O/f00-loop.mp4
enc -i $S/f00-raw-slow.mp4 -vf scale=960:540 $O/f00-raw.mp4
enc -i $S/f01-graded.mp4 -vf scale=960:540 $O/f01-graded.mp4
enc -i $S/f03-looks.mp4 -vf scale=960:-2 $O/f03-looks.mp4
enc -i $S/f04-askedit.mp4 -vf scale=960:-2 $O/f04-askedit.mp4
enc -i $S/f09-neon.mp4 $O/f09-neon.mp4
enc -i $S/f10-mono.mp4 $O/f10-mono.mp4
enc -i $S/f02-rawwipe.mp4 $O/f02-rawwipe.mp4
enc -i $S/f07-youtube.mp4 $O/f07-youtube.mp4
enc -i $S/f07-tiktok.mp4 $O/f07-tiktok.mp4
# filmstrip posters for the V1 block
for t in 0.4 1.2 2.0 2.8; do ffmpeg -v error -y -ss $t -i $S/f00-raw-slow.mp4 -frames:v 1 -vf scale=256:144 -q:v 4 $P/f00-$t.jpg; done
for t in 0.3 1.0; do ffmpeg -v error -y -ss $t -i $S/f01-graded.mp4 -frames:v 1 -vf scale=256:144 -q:v 4 $P/f01-$t.jpg; done
ls -la $O $P
