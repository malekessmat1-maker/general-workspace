#!/bin/bash
# Lets Playwright MCP's Chromium trust the cloud sandbox's HTTPS proxy CA.
# No-op outside Claude Code on the web.
set -euo pipefail

[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
CA=/root/.ccr/agent-proxy-ca.crt
[ -f "$CA" ] || exit 0

if ! command -v certutil >/dev/null 2>&1; then
  apt-get install -y libnss3-tools >/dev/null 2>&1 ||
    { apt-get update >/dev/null 2>&1 && apt-get install -y libnss3-tools >/dev/null 2>&1; }
fi

DB="sql:$HOME/.pki/nssdb"
mkdir -p "$HOME/.pki/nssdb"
[ -f "$HOME/.pki/nssdb/cert9.db" ] || certutil -N -d "$DB" --empty-password
certutil -D -d "$DB" -n ccr-agent-proxy >/dev/null 2>&1 || true
certutil -A -d "$DB" -n ccr-agent-proxy -t "C,," -i "$CA"
