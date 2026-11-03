#!/usr/bin/env bash
# Pro VO chain per line: 48k, HPF 70 Hz, formant-preserving pitch-down 1 semitone (rubberband), low-shelf warmth,
# mud cut, presence lift, de-ess, gentle 3:1 compression, peak-safe limiter. Room reverb is added in the mix (make_score.py).
set -euo pipefail
cd "$(dirname "$0")/../../production/voiceover/ai-narrator/lines"
mkdir -p ../processed
for f in raw_*.wav; do
  id=${f#raw_}; id=${id%.wav}
  ffmpeg -v error -y -i "$f" -af "aresample=48000,highpass=f=70,rubberband=pitch=0.94387:formant=preserved:pitchq=quality,equalizer=f=120:t=h:w=1.0:g=2.5,equalizer=f=320:t=q:w=1.2:g=-2,equalizer=f=3200:t=q:w=1.0:g=1.5,equalizer=f=11000:t=h:w=1:g=-1.5,deesser=i=0.35:m=0.5:f=0.55,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2,alimiter=limit=0.89" -ar 48000 -ac 1 -c:a flac -sample_fmt s32 "../processed/vo_${id}.flac"
done
echo processed $(ls ../processed | wc -l)
