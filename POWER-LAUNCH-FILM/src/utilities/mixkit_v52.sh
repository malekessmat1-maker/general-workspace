#!/usr/bin/env bash
# v5.2: fetch Mixkit clips (720p) after verifying each clip page's JSON-LD licence = Mixkit Stock Video Free License (#videoFree).
set -u; cd "$(dirname "$0")/../.."
for slug in "$@"; do id=${slug##*-}; page="https://mixkit.co/free-stock-video/$slug/"
  html=$(curl -sS -m 30 -A "Mozilla/5.0" "$page"); ld=$(printf '%s' "$html" | grep -o '"@type":"VideoObject"[^}]*' | head -1)
  if printf '%s' "$ld" | grep -q 'license/#videoFree'; then printf '%s\n%s\n' "$page" "$ld" > production/licensing/evidence/v52/mixkit-$id.txt
    curl -sS -m 120 -A "Mozilla/5.0" -o assets/footage/v52/mk-$id.mp4 "https://assets.mixkit.co/videos/$id/$id-720.mp4" && echo "OK $id $(stat -c %s assets/footage/v52/mk-$id.mp4)"
  else echo "NOLICENCE $slug"; fi; done
