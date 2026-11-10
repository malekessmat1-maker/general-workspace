#!/usr/bin/env bash
# Rebuild everything that lives in /dev/shm (wiped on container restart): sources, word-timing deps, plates, clips, textures, symlink.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p /dev/shm/btb/media /dev/shm/btb/audio /dev/shm/btb/plates /dev/shm/btb/qc /dev/shm/tmp /dev/shm/out exports production/progress
ln -sfn /dev/shm/btb/media assets/media
[ -s /dev/shm/btb/ep1.mp4 ] || curl -sSL --retry 4 -o /dev/shm/btb/ep1.mp4 "https://drive.usercontent.google.com/download?id=1NRVOq01EIFf9bcd8vvnmXGtBXGGMJsVZ&export=download&confirm=t"
INTRO_SRC=${BTB_INTRO:-/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef/56009cf4-BTB_Intro_MotionGraphics_as_sent.mp4}
[ -s /dev/shm/btb/intro.mp4 ] || cp "$INTRO_SRC" /dev/shm/btb/intro.mp4
python3 src/cues.py > /dev/null
if [ ! -f /dev/shm/btb/media/welcome-done ]; then
  python3 src/plates.py > /dev/shm/btb/plates.log; python3 src/prep.py > /dev/shm/btb/prep.log; touch /dev/shm/btb/media/welcome-done
fi
echo "prep ok"
