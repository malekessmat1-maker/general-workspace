#!/bin/bash
# The voice venv: VoiceStudio's own backend (cloned at /home/user/tools/era-waitlist-work/VoiceStudio) + what its MLX-Audio/Kokoro path
# imports, on the MLX CPU build for Linux; faster-whisper for verification. Weights: mlx-community/Kokoro-82M-bf16 @ a71e4d38 (Apache-2.0),
# fetched by vs_kokoro.py at the revision VoiceStudio pins. Resumable.
set -e; cd /home/user/tools/era-v2-work
[ -d venv-vs ] || uv venv -p /usr/bin/python3.11 venv-vs
export VIRTUAL_ENV=$PWD/venv-vs
uv pip install "mlx[cpu]" "mlx-audio>=0.4.4"
uv pip install --index-strategy unsafe-best-match --extra-index-url https://download.pytorch.org/whl/cpu "torch==2.6.0+cpu" "torchaudio==2.6.0+cpu" \
  "misaki[en]" faster-whisper soundfile num2words espeakng-loader phonemizer-fork \
  "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
echo VOICE_ENV_READY
