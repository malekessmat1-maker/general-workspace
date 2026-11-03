#!/usr/bin/env bash
# Two-pass loudnorm of a short deliverable's audio to -14 LUFS / <= -1.5 dBTP (video stream copied).
set -euo pipefail
f="$1"
J=$(ffmpeg -hide_banner -i "$f" -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys;s=sys.stdin.read();print(s[s.rfind('{'):s.rfind('}')+1])")
AF=$(echo "$J" | python3 -c "import sys,json;m=json.load(sys.stdin);print('loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:measured_thresh={input_thresh}:offset={target_offset}:linear=true,alimiter=limit=0.8:level=false'.format(**m))")
ffmpeg -v error -y -i "$f" -map 0:v -map 0:a -c:v copy -af "$AF" -c:a aac -b:a 320k -ar 48000 -movflags +faststart /dev/shm/norm-tmp.mp4 && mv /dev/shm/norm-tmp.mp4 "$f"
