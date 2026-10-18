#!/usr/bin/env bash
# Loudness-normalise the rendered MP4's audio to -14 LUFS with ONE static gain plus a transparent peak limiter (no compression, so the
# calm-to-chaos dynamics and the 11.625-12.0 s digital silence are untouched); a 4x-oversampled limiter at -2.4 dBFS keeps true peak <= -1.2 dBTP after AAC.
# Video stream copied; output trimmed to exactly 15.0 s.
# Usage: bash scripts/finalize.sh renders/final-render.mp4 gta6-fan-ad.mp4
set -euo pipefail
IN="$1"; OUT="$2"; TMP="${OUT%.mp4}.tmp.mp4"
M=$(ffmpeg -hide_banner -nostats -i "$IN" -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary)
I=$(echo "$M" | awk '/ I:/{print $2}'); TP=$(echo "$M" | awk '/Peak:/{print $2}')
G=$(python3 -c "print(round(-14.0-($I),2))")
echo "measured I=$I LUFS TP=$TP dBTP -> gain $G dB"
ffmpeg -v error -y -i "$IN" -map 0:v -map 0:a -c:v copy -af "volume=${G}dB,aresample=192000,alimiter=limit=0.76:attack=1:release=60:level=disabled,aresample=48000" -ar 48000 -c:a aac -b:a 192k -t 15 -movflags +faststart "$TMP"
mv "$TMP" "$OUT"; echo "wrote $OUT"
