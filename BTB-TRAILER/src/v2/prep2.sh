#!/usr/bin/env bash
# v2: rebuild everything in /dev/shm (wiped on restart): v1 prep (episode download, plates), whisper, v2 clips/flashes/slots/assets.
set -euo pipefail
cd "$(dirname "$0")/../.."
bash src/prep.sh > /dev/null
mkdir -p /dev/shm/btb/m2 /dev/shm/btb/a2 /dev/shm/out production/v2/progress
ln -sfn /dev/shm/btb/m2 assets/m2
[ -d /dev/shm/py/faster_whisper ] || (mkdir -p /dev/shm/py && TMPDIR=/dev/shm pip install -q --no-cache-dir --target /dev/shm/py faster-whisper)
python3 src/v2/cues2.py > /dev/null
[ -f /dev/shm/btb/m2/done ] || { python3 src/v2/prep2.py > /dev/shm/btb/prep2.log; touch /dev/shm/btb/m2/done; }
echo "prep2 ok"
