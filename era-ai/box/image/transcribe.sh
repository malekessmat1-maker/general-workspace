#!/bin/sh
# Era Box: transcribe one job's footage (MEDIA_URL) and report to CALLBACK_URL. Scratch in TMPDIR.
# On a GPU container, CTranslate2 finds cuBLAS and cuDNN in the venv's nvidia-* wheels (box/image/Dockerfile).
set -eu
mkdir -p "${TMPDIR:-/tmp}"
for d in /opt/era-transcribe/lib/python3*/site-packages/nvidia/cublas/lib /opt/era-transcribe/lib/python3*/site-packages/nvidia/cudnn/lib; do
  [ -d "$d" ] && LD_LIBRARY_PATH="$d${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
done
export LD_LIBRARY_PATH="${LD_LIBRARY_PATH:-}"
exec /opt/era-transcribe/bin/python /opt/era-transcribe-app/transcribe.py "$@"
