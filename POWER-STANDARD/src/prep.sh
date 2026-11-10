#!/usr/bin/env bash
# Rebuild everything that lives in /dev/shm (wiped on container restart): media cache + symlink.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p /dev/shm/ps/media /dev/shm/ps/audio /dev/shm/ps/qc /dev/shm/tmp /dev/shm/out exports production/progress
ln -sfn /dev/shm/ps/media assets/media
[ -f /dev/shm/ps/media/scopeB.png ] || python3 src/prep.py > /dev/null
echo "prep ok"
