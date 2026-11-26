#!/bin/bash
# POWER-EXPLAIN v5 "THE P": rebuilds everything from disk. Stages (default: all, in order):
#   prep    portfolio clips -> JPG sequences, 2D textures            (src/v5/prep_clips.py, src/v5/textures.py)
#   build   the Blender world -> /dev/shm/five-explain5/scene.blend   (src/v5/build.py, Cycles 1600x900, 4 spp + OIDN)
#   frames  resumable render, 1 Blender process x 4 threads, under nohup; frames mirrored to disk every 2 min ($BK) so a container
#           restart that wipes /dev/shm only loses the last minutes; `render.sh frames` returns at once, `render.sh wait` blocks
#   finish  post (grade, bloom, grain, CA, letterbox, upscale to 1080p, captions + URL), mix, mux, exports, QC
# Needs: Blender 4.5 LTS at /home/user/tools/blender (official linux-x64 build), python3 with numpy scipy soundfile pyloudnorm opencv-python pillow fonttools.
# Not in git: assets/v5 (HDRI + textures + fonts, see production/ASSET-SOURCES.csv), production/vo/*.wav, the portfolio, the sfx libraries, the music file.
set -e
cd "$(dirname "$0")/../.."; ROOT=$PWD; SHM=/dev/shm/five-explain5; RAW=$SHM/raw; BK=/home/user/tools/five-explain5-raw
# /dev/shm is wiped on a container restart: keep the whole work dir on disk and link it into /dev/shm
WK=/home/user/tools/five-explain5-work; mkdir -p $WK; [ -L $SHM ] || { [ -d $SHM ] && rsync -a $SHM/ $WK/ && rm -rf $SHM; ln -s $WK $SHM; }
BL=/home/user/tools/blender/blender-4.5.17-linux-x64/blender; mkdir -p $SHM/ $RAW $BK exports ../exports production/audio production/progress
stage=${1:-all}
if [[ $stage == all || $stage == prep ]]; then
  [ -s production/vo/voice_v3.wav ] || python3 src/v3/voice.py
  [ -s assets/v5/fonts/Montserrat-900.ttf ] || python3 -c "
from fontTools.ttLib import TTFont; from fontTools.varLib import instancer
for w in (900, 800, 600): instancer.instantiateVariableFont(TTFont('../../POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'), {'wght': w}).save(f'assets/v5/fonts/Montserrat-{w}.ttf')"
  (cd /tmp && python3 "$ROOT/src/v5/prep_clips.py" && python3 "$ROOT/src/v5/textures.py")
fi
if [[ $stage == all || $stage == build ]]; then
  [ -s $SHM/scene.blend ] || (cd /tmp && $BL -b --factory-startup -P "$ROOT/src/v5/build.py" -- --res 1600x900 --spp 4 2>&1 | grep -E "BUILD|Error")
fi
if [[ $stage == all || $stage == frames ]]; then
  rsync -a $BK/ $RAW/ 2>/dev/null || true                     # restore frames saved before a restart
  if ! pgrep -f "five-explain5/scene.blend -P .*render_frames.py" > /dev/null; then
    nohup $BL -b $SHM/scene.blend -P "$ROOT/src/v5/render_frames.py" -- $RAW 0 1295 > $SHM/render.log 2>&1 &
    echo $! > $SHM/render.pid
    nohup bash -c "while kill -0 $(cat $SHM/render.pid) 2>/dev/null; do sleep 120; rsync -a --exclude '*.tmp.jpg' $RAW/ $BK/; done; rsync -a --exclude '*.tmp.jpg' $RAW/ $BK/" > /dev/null 2>&1 &
  fi
  echo "render running (pid $(cat $SHM/render.pid)); progress: ls $RAW | wc -l"
fi
if [[ $stage == wait || $stage == all ]]; then
  while kill -0 $(cat $SHM/render.pid) 2>/dev/null; do sleep 60; done
fi
if [[ $stage == all || $stage == finish ]]; then
  [ $(ls $RAW/*.jpg | grep -v tmp | wc -l) -ge 1296 ] || { echo "frames incomplete"; exit 1; }
  python3 src/v5/captions.py
  python3 src/v5/post.py --workers 3
  python3 src/v5/mix.py
  ffmpeg -v error -y -framerate 30 -i $SHM/post/%05d.jpg -i production/audio/mix_v5.wav -c:v libx264 -preset slow -crf 20 -maxrate 3600k -bufsize 7200k \
    -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 224k -movflags +faststart -shortest exports/POWER-EXPLAIN-16x9-v5.mp4
  cp exports/POWER-EXPLAIN-16x9-v5.mp4 ../exports/
  bash src/v5/qc.sh
fi
