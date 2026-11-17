#!/usr/bin/env bash
# Rebuild everything that lives in /dev/shm (wiped on container restart): textures, clips, washes, symlinks.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p /dev/shm/mk/media /dev/shm/mk/audio /dev/shm/mk/qc /dev/shm/tmp /dev/shm/out exports production/progress
ln -sfn /dev/shm/mk/media assets/media
[ -f /dev/shm/mk/media/streak.jpg ] || python3 src/textures.py
[ -f /dev/shm/mk/media/wc5.jpg ] || python3 src/prep.py
echo "prep ok"
