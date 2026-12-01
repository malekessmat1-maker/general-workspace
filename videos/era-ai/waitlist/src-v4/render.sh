#!/bin/bash
# ERA AI waitlist film "UNLOCKED" v4: full rebuild from disk. Resumable (Blender frames and film frames already on disk are kept).
# Needs: python3 with playwright numpy scipy soundfile pyloudnorm opencv-python pillow; Chromium preinstalled under /opt/pw-browsers
# (never `playwright install`); Blender 4.5 at /home/user/tools/blender. Reuses read-only: v3's footage frame sequences + Kling clips
# (/home/user/tools/era-v3-work), v1's cloned voice takes, music, Higgsfield media, fonts and the TTS/whisper venv (/home/user/tools/era-waitlist-work).
set -e; cd "$(dirname "$0")"; WORK=/home/user/tools/era-v4-work; EXP=../exports; mkdir -p $EXP ../notes $WORK/qc $WORK/r3d
PY1=/home/user/tools/era-waitlist-work/venv-tts/bin/python
# 1. textures for Blender (v4 adds tex/slab9), 2. the Blender shots (~45 min on 4 CPUs; detached + resumable), 3. bloom + WebP
[ -f $WORK/tex/slab9/0059.png ] || python3 tex.py
if [ "$(ls $WORK/r3d/mark/*.png $WORK/frames/3d/mark/*.webp 2>/dev/null | wc -l)" -lt 319 ]; then bash run3d.sh; fi
python3 post3d.py --clean
# 4. footage frames (linked from v3), 5. cues (VO placement, captions), 6. mix
python3 prep.py; python3 cues.py > /dev/null; python3 mix.py
# 7. film frames, both cuts, 8. encode, 9. QC
for AR in ${ARS:-9x16 16x9}; do python3 render.py --ar $AR --workers ${WK:-2} --resume; done
for AR in ${ARS:-9x16 16x9}; do
  OUT=$EXP/ERA-WAITLIST-v4-${AR}.mp4
  ffmpeg -v error -y -framerate 30 -i $WORK/out-$AR/%05d.jpg -i $WORK/mix.wav -c:v libx264 -preset slow -crf 19 -maxrate 4200k -bufsize 8400k -pix_fmt yuv420p \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $OUT
  python3 qc.py $OUT 41.8
done
HF_HOME=/home/user/tools/era-waitlist-work/hf $PY1 caption_check.py $EXP/ERA-WAITLIST-v4-9x16.mp4 | tail -1
