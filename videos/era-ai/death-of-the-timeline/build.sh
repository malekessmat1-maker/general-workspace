#!/usr/bin/env bash
# Builds the 90s ERA AI ad from scratch. Free: Piper TTS + numpy synthesis + Chromium canvas + ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p vo build
VOICES=${VOICES:-/tmp/voices}
if [ ! -f "$VOICES/en_US-ryan-high.onnx" ]; then
  mkdir -p "$VOICES"
  for v in en/en_US/ryan/high/en_US-ryan-high en/en_GB/cori/high/en_GB-cori-high en/en_US/lessac/high/en_US-lessac-high; do
    n=$(basename $v)
    curl -sSL -o "$VOICES/$n.onnx" "https://huggingface.co/rhasspy/piper-voices/resolve/main/$v.onnx"
    curl -sSL -o "$VOICES/$n.onnx.json" "https://huggingface.co/rhasspy/piper-voices/resolve/main/$v.onnx.json"
  done
fi
python3 make_vo.py            # voiceover lines -> vo/*.wav + build/cues.json
python3 audio.py              # score + sound design + VO mix -> build/era_ad_audio_raw.wav
ffmpeg -y -v error -i build/era_ad_audio_raw.wav -af "volume=1.4dB,alimiter=limit=0.84:attack=1:release=60:level=false,volume=-1.8dB" -ar 48000 build/era_ad_audio.wav
# picture: 2700 frames @30fps, rendered in 4 parallel Chromium workers
for k in 0 1 2 3; do node render.js seg $((k*675)) $(((k+1)*675)) build/part$k.mp4 & done; wait
printf "file 'part%d.mp4'\n" 0 1 2 3 > build/parts.txt
ffmpeg -y -v error -f concat -safe 0 -i build/parts.txt -i build/era_ad_audio.wav \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 21 -pix_fmt yuv420p -tune grain \
  -c:a aac -b:a 256k -movflags +faststart -shortest era-death-of-the-timeline-16x9-master.mp4
echo "done -> era-death-of-the-timeline-16x9-master.mp4"
