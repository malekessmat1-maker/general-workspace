#!/usr/bin/env bash
# Two-pass loudness normalisation of a rendered MP4's audio to -14 LUFS / -1.5 dBTP (video stream copied), trimmed to 52 s.
# Usage: bash scripts/finalize.sh renders/final.mp4 era-launch-remarkable.mp4
set -euo pipefail
IN="$1"; OUT="$2"; TMP="${OUT%.mp4}.tmp.mp4"
J=$(ffmpeg -hide_banner -i "$IN" -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys;s=sys.stdin.read();print(s[s.rfind('{'):s.rfind('}')+1])")
AF=$(echo "$J" | python3 -c "import sys,json;m=json.load(sys.stdin);print('loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:measured_thresh={input_thresh}:offset={target_offset}:linear=true'.format(**m))")
ffmpeg -v error -y -i "$IN" -map 0:v -map 0:a -c:v copy -af "$AF" -ar 48000 -c:a aac -b:a 192k "$TMP"
ffmpeg -v error -y -i "$TMP" -c copy -t 52 -movflags +faststart "$OUT" && rm -f "$TMP"
echo "wrote $OUT"
