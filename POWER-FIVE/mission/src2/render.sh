#!/bin/bash
# MISSION v2: full rebuild from disk (the RAM disk is wiped on a container restart). Needs: pip install playwright numpy scipy soundfile pyloudnorm opencv-python-headless; Chromium preinstalled under /opt/pw-browsers (never `playwright install`).
# assets/ is not in git. Fonts and music as v1 (see ../src/render.sh). Stock clips: production/FOOTAGE-SOURCES.csv -> assets/stock/<id>.mp4 (Mixkit) and assets/stock/cv-<name>.mp4 (Coverr).
# Textures: ambientcg.com/get?file=<Asphalt012|Facade001|Facade005|Facade006|Facade009>_1K-JPG.zip unpacked to assets/tex/<name>/; HDRI: dl.polyhaven.org/file/ph-assets/HDRIs/hdr/<1k|4k>/belfast_sunset_puresky_<1k|4k>.hdr -> assets/tex/sky_<1k|4k>.hdr
set -e; cd "$(dirname "$0")"; SHM=/dev/shm/five-mission2; OUT=../exports/POWER-MISSION-16x9-v2.mp4
python3 cues.py > /dev/null; [ -f $SHM/tracks.json ] || python3 prep.py
python3 render.py game --workers 2 --resume        # stage A: the gameplay (3D, slow)
python3 render.py film --workers 2 --resume        # stage B: the film (compositing, fast)
python3 mix.py
mkdir -p ../exports ../../exports
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i $SHM/mix.wav -c:v libx264 -preset medium -crf 20 -maxrate 4300k -bufsize 8600k -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 224k -movflags +faststart -shortest $OUT
cp $OUT ../../exports/; ls -la $OUT
