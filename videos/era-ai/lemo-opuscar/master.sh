#!/bin/sh
# master.sh: two-pass loudnorm (-14 LUFS, TP -1.2) + H.264 mux.
# Used instead of $LIB/core/render/mux.sh because, with ffmpeg 6.1, mux.sh's decode check reads
# loudnorm's -progress out_time (which stops ~3 s early) and wrongly reports the WAV as truncated.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
J=$(ffmpeg -hide_banner -i "$HERE/out/mix.wav" -af loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
v() { echo "$J" | grep "\"$1\"" | cut -d'"' -f4; }
ffmpeg -hide_banner -loglevel error -y -i "$HERE/out/video.mp4" -i "$HERE/out/mix.wav" -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 24 -threads 2 \
  -af "loudnorm=I=-14:TP=-1.2:LRA=11:measured_I=$(v input_i):measured_TP=$(v input_tp):measured_LRA=$(v input_lra):measured_thresh=$(v input_thresh):offset=$(v target_offset):linear=true,aresample=48000" \
  -c:a aac -b:a 192k -shortest -movflags +faststart "$HERE/era-ai-lemo-opuscar.mp4"
ffmpeg -hide_banner -nostats -i "$HERE/era-ai-lemo-opuscar.mp4" -af ebur128 -f null - 2>&1 | grep -E '^ +I:'
