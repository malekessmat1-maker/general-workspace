#!/usr/bin/env bash
# Build one ZIP per skill in .claude/skills, ready to upload to claude.ai
# (Settings → Capabilities → Skills) for use in Claude chat and Cowork.
# Usage: scripts/build-skill-zips.sh [out-dir]   (default: dist/skills)
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:-dist/skills}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
for dir in .claude/skills/*/; do
  name="$(basename "$dir")"
  [ -f "$dir/SKILL.md" ] || continue
  rm -f "$out/$name.zip"
  (cd .claude/skills && zip -qr -X "$out/$name.zip" "$name" -x '*/node_modules/*' '*/.DS_Store')
  echo "$out/$name.zip"
done
