#!/usr/bin/env bash
# Fail-safe checkpointing: every INTERVAL seconds, commit any work in progress
# and push it to the working branch so nothing is lost if a session ends.
# Usage: scripts/autosave.sh [interval_seconds]   (default 600 = 10 minutes)
set -u
INTERVAL="${1:-600}"
REPO_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
BRANCH="$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)"
while true; do
  sleep "$INTERVAL"
  cd "$REPO_ROOT" || exit 1
  if [ -n "$(git status --porcelain)" ]; then
    stamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "- ${stamp} autosave checkpoint" >> era-ai/_progress/CHECKPOINTS.log
    git add -A && git commit -q -m "chore(autosave): checkpoint ${stamp}" \
      && for d in 2 4 8 16; do git push -q -u origin "$BRANCH" && break || sleep "$d"; done
  fi
done
