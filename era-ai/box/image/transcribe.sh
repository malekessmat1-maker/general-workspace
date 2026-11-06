#!/bin/sh
# Era Box: transcribe one job's footage (MEDIA_URL) and report to CALLBACK_URL. Scratch in TMPDIR.
set -eu
mkdir -p "${TMPDIR:-/tmp}"
exec /opt/era-transcribe/bin/python /opt/era-transcribe-app/transcribe.py "$@"
