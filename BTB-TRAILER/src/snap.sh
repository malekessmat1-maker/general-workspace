#!/usr/bin/env bash
# dev helper: snapshots of the current index.html at the given times -> /dev/shm/btb/snap/ (+ contact sheet). usage: snap.sh "t1,t2,..." [cols]
set -euo pipefail; cd "$(dirname "$0")/.."
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh; mkdir -p /dev/shm/tmp
O=/dev/shm/btb/snap; rm -rf $O; mkdir -p $O
npx hyperframes snapshot --at "$1" --no-end --no-browser-gpu --timeout 180000 -o $O 2>&1 | grep -iE "error|fail|warn|timeout" || true
ls $O | head -60
