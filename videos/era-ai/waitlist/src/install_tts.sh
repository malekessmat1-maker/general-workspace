#!/bin/bash
# Chatterbox (MIT) in its own venv, CPU torch. Resumable.
set -e
cd /home/user/tools/era-waitlist-work
[ -d venv-tts ] || uv venv -p /usr/bin/python3.11 venv-tts
export VIRTUAL_ENV=$PWD/venv-tts UV_CACHE_DIR=$PWD/uv-cache
uv pip install "setuptools<81" && uv pip install --index-strategy unsafe-best-match --extra-index-url https://download.pytorch.org/whl/cpu "torch==2.6.0+cpu" "torchaudio==2.6.0+cpu" chatterbox-tts faster-whisper
echo INSTALL_DONE
