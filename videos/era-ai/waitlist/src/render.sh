#!/bin/bash
# ERA AI waitlist film "UNLOCKED": full rebuild from disk. Resumable (frames already rendered are kept).
# Needs: python3 with playwright numpy scipy soundfile pyloudnorm; Chromium preinstalled under /opt/pw-browsers (never `playwright install`);
# the TTS venv (install_tts.sh: Chatterbox + faster-whisper) only for steps 1-2. Generated media (Higgsfield) are in $WORK/gen (see CREDITS.md).
set -e; cd "$(dirname "$0")"; WORK=/home/user/tools/era-waitlist-work; EXP=../exports; mkdir -p $EXP ../notes $WORK/qc
PY=$WORK/venv-tts/bin/python; export HF_HOME=$WORK/hf
# 1-2. voice: clone takes (Chatterbox, MIT) + whisper verification / pick
[ -f $WORK/vo/takes.json ] || { HF_HOME=$WORK/hf $PY tts.py 3; $PY vo_check.py; }
# 3. footage -> frames; 4. cues; 5. mix
[ -d $WORK/frames/askedit ] || python3 prep.py
python3 cues.py > /dev/null
python3 mix.py
# 6. frames, both cuts (2 workers each)
for AR in ${ARS:-9x16 16x9}; do python3 render.py --ar $AR --workers ${WK:-2} --resume; done
# 7. encode
for AR in ${ARS:-9x16 16x9}; do
  OUT=$EXP/ERA-WAITLIST-${AR}.mp4
  ffmpeg -v error -y -framerate 30 -i $WORK/out-$AR/%05d.jpg -i $WORK/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 3600k -bufsize 7200k -pix_fmt yuv420p \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $OUT
  ls -la $OUT
done
