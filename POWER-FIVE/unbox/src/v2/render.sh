#!/bin/bash
# Rebuilds UNBOXING YOUR NEXT VIDEO v2 from disk: cues -> portfolio frames -> HDRI + textures -> frames (resumable, 2 workers) -> mix -> mux -> exports -> QC.
# Needs: pip install playwright numpy scipy soundfile pyloudnorm (Chromium is preinstalled under /opt/pw-browsers: do not run `playwright install`).
# Not in git (see production/FOOTAGE-SOURCES.csv and MUSIC-LICENCE.md): assets/hdri/studio_small_09_2k.hdr, assets/tex/<id>/<id>_1K-JPG_*.jpg (ambientCG zips unpacked), assets/music/bassimat-859546.mp3, POWER-FIVE/sfx2/*.mp3.
set -e
cd "$(dirname "$0")/../.."; SHM=/dev/shm/five-unbox2; mkdir -p $SHM/out exports ../exports production/audio
python3 src/v2/cues.py
[ -d $SHM/site/clips/lc ] || bash src/v2/prep.sh
python3 src/v2/unbox_render.py --workers 2 --resume
python3 src/v2/mix.py
ffmpeg -v error -y -framerate 30 -i $SHM/out/%05d.jpg -i production/audio/mix_v2.wav -c:v libx264 -preset slow -crf 18 -maxrate 4500k -bufsize 9000k -pix_fmt yuv420p -profile:v high -r 30 -c:a aac -b:a 320k -movflags +faststart -shortest exports/POWER-UNBOX-16x9-v2.mp4
cp exports/POWER-UNBOX-16x9-v2.mp4 ../exports/
bash src/v2/qc.sh
