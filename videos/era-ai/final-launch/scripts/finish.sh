#!/usr/bin/env bash
# One unified finishing pass for every deliverable + loudness: halation (warm highlight bloom), gentle vignette, fine grain,
# legal-range clamp (no clipped whites), then two-pass loudnorm to -14 LUFS / -1 dBTP.
# Usage: finish.sh <in.mp4> <out.mp4> <scale: 1|2> <mode: master|web> [duration]
#   master = 4K H.264 High@5.1 ~40 Mb/s ; web = 1080p-class H.264 High CRF-targeted (< 50 MB)
set -euo pipefail
IN="$1"; OUT="$2"; S="${3:-1}"; MODE="${4:-web}"; DUR="${5:-}"
SIG=$((14 * S)); GR=$((5 + S))
PRE=""; [ -n "${DOWN:-}" ] && PRE="scale=${DOWN}:flags=lanczos,"
VF="${PRE}format=gbrp,split[a][b];[b]lutrgb=r='clip((val-182)*3\,0\,255)':g='clip((val-182)*3\,0\,255)*0.5':b='clip((val-182)*3\,0\,255)*0.22',gblur=sigma=${SIG}[h];[a][h]blend=all_mode=screen:all_opacity=0.2,vignette=angle=PI/6.5,format=yuv420p,noise=c0s=${GR}:c0f=t,lutyuv=y='clip(val\,16\,235)':u='clip(val\,16\,240)':v='clip(val\,16\,240)'"
J=$(ffmpeg -hide_banner -i "$IN" -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys;s=sys.stdin.read();print(s[s.rfind('{'):s.rfind('}')+1])")
AF=$(echo "$J" | python3 -c "import sys,json;m=json.load(sys.stdin);print('loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:measured_thresh={input_thresh}:offset={target_offset}:linear=true'.format(**m))")
T=(); [ -n "$DUR" ] && T=(-t "$DUR")
if [ "$MODE" = master ]; then
  V=(-c:v libx264 -preset slow -profile:v high -level:v 5.1 -b:v 40M -maxrate 48M -bufsize 80M -pix_fmt yuv420p -r 24 -g 48 -x264-params "aq-mode=3")
else
  V=(-c:v libx264 -preset slow -profile:v high -crf "${CRF:-19}" -maxrate "${MAXR:-6M}" -bufsize 12M -pix_fmt yuv420p -r 24 -g 48)
fi
ffmpeg -v error -y -i "$IN" "${T[@]}" -filter_complex "[0:v]${VF}[v]" -map "[v]" -map 0:a "${V[@]}" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -af "$AF" -ar 48000 -c:a aac -b:a 256k -movflags +faststart "$OUT"
echo "wrote $OUT ($(du -h "$OUT" | cut -f1))"
