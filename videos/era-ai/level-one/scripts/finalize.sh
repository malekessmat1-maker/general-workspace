#!/usr/bin/env bash
# Final delivery encode: x264 two-pass at a size-capped bitrate (< 40 MB for 62 s) + two-pass loudnorm to -14 LUFS / -1.5 dBTP, AAC 192k.
# Usage: [DUR=76.45] bash scripts/finalize.sh renders/master.mp4 era-level-one.mp4 [video_kbps]   (DUR defaults to 62 = v1/v2)
set -euo pipefail
IN="$1"; OUT="$2"; VB="${3:-4500}"; T=renders/_fin; mkdir -p "$T"
J=$(ffmpeg -hide_banner -i "$IN" -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys;s=sys.stdin.read();print(s[s.rfind('{'):s.rfind('}')+1])")
AF=$(echo "$J" | python3 -c "import sys,json;m=json.load(sys.stdin);print('loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:measured_thresh={input_thresh}:offset={target_offset}:linear=true'.format(**m))")
ffmpeg -v error -y -i "$IN" -map 0:v -c:v libx264 -preset slow -b:v ${VB}k -pass 1 -passlogfile "$T/x264" -pix_fmt yuv420p -an -f mp4 /dev/null
ffmpeg -v error -y -i "$IN" -map 0:v -map 0:a -c:v libx264 -preset slow -b:v ${VB}k -maxrate $((VB*2))k -bufsize $((VB*2))k -pass 2 -passlogfile "$T/x264" -pix_fmt yuv420p -profile:v high \
  -af "$AF" -ar 48000 -c:a aac -b:a 192k -t "${DUR:-62}" -movflags +faststart "$OUT"
rm -rf "$T"; echo "wrote $OUT ($(du -h "$OUT" | cut -f1))"
