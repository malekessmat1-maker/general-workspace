#!/bin/bash
# ERA waitlist v2: rebuild ONE film from disk (resumable: frames already rendered are kept; pass FRESH=1 to redraw all).
# usage: render.sh A|B|C|D      Needs python3 (playwright numpy scipy soundfile pyloudnorm), the VoiceStudio venv (venv-vs, see
# install_voice.sh) for the voice + whisper steps, Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
# Swapping a hero shot: replace WORK/slots/<slot>.mp4, run `python3 prep.py <clip>` (SLOTS.md), then this script with FRESH=1.
set -e; cd "$(dirname "$0")"; F=$1; WORK=/home/user/tools/era-v2-work; PY=$WORK/venv-vs/bin/python; mkdir -p ../exports ../notes
declare -A NAME=([A]=ERA-V2-A-CREATOR-POV [B]=ERA-V2-B-ERA-SPEAKS [C]=ERA-V2-C-OLD-VS-ERA [D]=ERA-V2-D-VIEWERS-CHALLENGE)
# 1. voice: VoiceStudio Kokoro takes (vs_kokoro.py), 2. faster-whisper verification + pick
$PY vs_kokoro.py films/${F}_lines.json $WORK/$F/vo/takes ${TAKES:-1}
$PY vo_check.py $F
# 3. footage/slots -> frames (only missing clips), 4. cues, 5. mix
python3 prep.py; python3 cues.py $F; python3 mix.py $F
# 6. frames
[ -n "$FRESH" ] && rm -rf $WORK/$F/out
python3 render.py $F --workers ${WK:-3} --resume
# 7. encode
OUT=../exports/${NAME[$F]}.mp4
ffmpeg -v error -y -framerate 30 -i $WORK/$F/out/%05d.jpg -i $WORK/$F/mix.wav -c:v libx264 -preset slow -crf 20 -maxrate 3200k -bufsize 6400k -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $OUT
# 8. QC
python3 qc.py $OUT ${QS:-10}; $PY caption_check.py $F $OUT
