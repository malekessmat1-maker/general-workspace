#!/usr/bin/env bash
# Installs the transcriber into a sandbox (or any Linux box with Python 3.10+) and caches both models,
# so a snapshot of the result starts jobs without downloading anything.
#   WHISPER_MODELS  which models to cache (default "small medium"; transcribe.py uses medium for Arabic)
set -euo pipefail
MODEL_DIR="${MODEL_DIR:-/opt/era-models}"
VENV="${VENV:-/opt/era-transcribe}"
mkdir -p "$MODEL_DIR" "$VENV" 2>/dev/null || { sudo mkdir -p "$MODEL_DIR" "$VENV"; sudo chown -R "$(id -u)" "$MODEL_DIR" "$VENV"; }
python3 -m venv "$VENV"
"$VENV/bin/pip" install --quiet --upgrade pip
"$VENV/bin/pip" install --quiet -r "$(dirname "$0")/requirements.txt"
MODEL_DIR="$MODEL_DIR" WHISPER_MODELS="${WHISPER_MODELS:-small medium}" "$VENV/bin/python" - <<'PY'
import os
from faster_whisper import WhisperModel
for name in os.environ.get("WHISPER_MODELS", "small medium").split():
    WhisperModel(name, device="cpu", compute_type="int8", download_root=os.environ["MODEL_DIR"])
    print("cached", name)
PY
"$VENV/bin/python" -c "import imageio_ffmpeg; print('ffmpeg', imageio_ffmpeg.get_ffmpeg_exe())"
