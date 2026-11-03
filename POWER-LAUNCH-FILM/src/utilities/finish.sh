#!/usr/bin/env bash
# Finishing pass for every deliverable: subtle halation (warm highlight bloom), gentle vignette, fine film grain,
# legal-range clamp, then mux the mastered score/VO mix (already -14 LUFS / <= -1 dBTP) as AAC.
# Usage: finish.sh <raw.mp4> <out.mp4> <audio (flac|m4a|wav)> <mode: web|master|vertical|social> [audio_offset_s] [duration_s]
set -euo pipefail
IN="$1"; OUT="$2"; AUD="$3"; MODE="${4:-web}"; AOFF="${5:-0}"; DUR="${6:-}"
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$IN")
S=$(( W >= 3000 ? 2 : 1 )); SIG=$((12 * S)); GR=$(( W >= 3000 ? 3 : 4 )); GR=${FINISH_GRAIN:-$GR}   # v7.2 passes FINISH_GRAIN=7 (softer film texture)
VF="format=gbrp,split[a][b];[b]lutrgb=r='clip((val-190)*3\,0\,255)':g='clip((val-190)*3\,0\,255)*0.55':b='clip((val-190)*3\,0\,255)*0.25',gblur=sigma=${SIG}[h];[a][h]blend=all_mode=screen:all_opacity=0.16,vignette=angle=PI/7,format=yuv420p,noise=c0s=${GR}:c0f=t,lutyuv=y='clip(val\,16\,235)':u='clip(val\,16\,240)':v='clip(val\,16\,240)'"
case "$MODE" in
  master2)  V=(-c:v libx264 -preset slow -profile:v high -level:v 5.1 -crf 15 -maxrate 30M -bufsize 60M -tune film) ;;
  web2)     V=(-c:v libx264 -preset slow -profile:v high -level:v 4.2 -crf 18 -maxrate 10M -bufsize 20M -tune film) ;;
  vertical2) V=(-c:v libx264 -preset slow -profile:v high -level:v 4.2 -crf 18 -maxrate 10M -bufsize 20M -tune film) ;;
  master)   V=(-c:v libx264 -preset slow -profile:v high -level:v 5.1 -crf 21 -maxrate 5.5M -bufsize 11M -tune film) ;;
  vertical) V=(-c:v libx264 -preset slow -profile:v high -level:v 4.2 -crf 21 -maxrate 3.6M -bufsize 7.2M -tune film) ;;
  social)   V=(-c:v libx264 -preset slow -profile:v high -level:v 4.2 -crf 19 -maxrate 8M -bufsize 16M -tune film) ;;
  *)        V=(-c:v libx264 -preset slow -profile:v high -level:v 4.2 -crf 21 -maxrate 3.2M -bufsize 6.4M -tune film) ;;
esac
T=(); [ -n "$DUR" ] && T=(-t "$DUR")
ffmpeg -v error -y -i "$IN" -ss "$AOFF" -i "$AUD" "${T[@]}" -filter_complex "[0:v]${VF}[v]" -map "[v]" -map 1:a \
  "${V[@]}" -pix_fmt yuv420p -r 24 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "wrote $OUT ($(du -h "$OUT" | cut -f1))"
