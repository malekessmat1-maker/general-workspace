#!/usr/bin/env bash
# v4 VO post (same chain as v2) (light, natural - no pitch shift): 48 kHz, trim silence (keep 80 ms head / 300 ms tail), HPF 60 Hz, close-mic warmth
# (+1.5 dB @120 Hz shelf), -1.5 dB mud @300 Hz, +1.2 dB presence @3.2 kHz, gentle de-ess, 2.5:1 compression, peak limiter.
set -euo pipefail
cd "$(dirname "$0")/../../production/voiceover/chatterbox-v4"
mkdir -p processed
for f in selected/vo_*.wav; do
  id=$(basename "$f" .wav)
  ffmpeg -v error -y -i "$f" -af "aresample=48000,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.08,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.30,areverse,highpass=f=60,equalizer=f=120:t=h:w=1.0:g=1.5,equalizer=f=300:t=q:w=1.2:g=-1.5,equalizer=f=3200:t=q:w=1.0:g=1.2,deesser=i=0.25:m=0.5:f=0.55,acompressor=threshold=-21dB:ratio=2.5:attack=10:release=160:makeup=2,alimiter=limit=0.89" -ar 48000 -ac 1 -c:a flac -sample_fmt s32 "processed/$id.flac"
done
echo processed $(ls processed | wc -l)
