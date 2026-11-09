#!/usr/bin/env bash
# Rebuild everything that lives in /dev/shm (wiped on container restart): textures, clips, washes, symlinks.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p /dev/shm/pm/media /dev/shm/pm/audio /dev/shm/pm/qc /dev/shm/tmp /dev/shm/out exports production/progress
ln -sfn /dev/shm/pm/media assets/media
[ -f /dev/shm/pm/media/streak.jpg ] || python3 src/textures.py
[ -f /dev/shm/pm/media/wc5.jpg ] || python3 src/prep.py
echo "prep ok"
