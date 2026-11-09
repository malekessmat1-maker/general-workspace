#!/usr/bin/env bash
# dev helper: snapshots of the current index.html at the given times -> /dev/shm/pm/snap/at-<t>s.png (+ a sheet)
set -euo pipefail; cd "$(dirname "$0")/.."
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
O=${2:-/dev/shm/pm/snap}; rm -rf $O; mkdir -p $O
npx hyperframes snapshot --at "$1" --no-end --no-browser-gpu --timeout 120000 -o $O 2>&1 | grep -iE "error|fail|warn|timeout" || true
ls $O | head -40
