#!/bin/bash
# Rebuilds POWER-EXPLAIN v3 (founder voice, real footage) from disk: voice clean + word timings -> shots -> captions (+ never-early check)
# -> footage prep (cv2) -> frames (resumable, 3 workers) -> mix -> mux -> exports -> QC. v1 and v2 are built by src/render.sh (see its header).
# Needs: pip install playwright numpy scipy soundfile pyloudnorm opencv-python; faster-whisper in /dev/shm/py (see COMMON.md) for the word timings.
# Not in git: production/vo/founder_raw.wav (the client's recording), assets/footage/*.mp4 (URLs in production/FOOTAGE-SOURCES.csv),
# assets/music/Trap_Beat_Banger.mp3, POWER-FIVE/sfx2/*.mp3, POWER-MEANING/production/sfx-gen/*.mp3, the portfolio clips.
set -e
cd "$(dirname "$0")/../.."; SHM=/dev/shm/five-explain; mkdir -p $SHM/out3 $SHM/v3 exports ../exports production/audio production/progress
python3 src/v3/voice.py
if [ ! -s production/v3_words.json ] || [ "$REWORD" = 1 ]; then
  for m in small.en base.en; do (cd /tmp && PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf python3 "$OLDPWD/src/v3/whisper_words.py" "$OLDPWD/production/vo/voice_v3.wav" $SHM/v3/w_${m%%.*}.json $m); done
  python3 src/v3/words.py
fi
python3 src/v3/shots.py; python3 src/v3/captions.py
python3 src/v3/prep.py
python3 src/v3/render.py --workers ${WORKERS:-3} --resume
python3 src/v3/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out3/%05d.jpg -i production/audio/mix_v3.wav -c:v libx264 -preset slow -crf 21 -maxrate 4100k -bufsize 8200k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 224k -movflags +faststart -shortest exports/POWER-EXPLAIN-16x9-v3.mp4
cp exports/POWER-EXPLAIN-16x9-v3.mp4 ../exports/
bash src/v3/qc.sh
