# syntax=docker/dockerfile:1
# Era Box job image: the render stack (Chrome Headless Shell, Remotion, ffmpeg, the composition bundle) and the
# transcription stack (faster-whisper, CPU int8, with its models), installed at build time so jobs start at
# once and download nothing but their footage, the fonts of an edit (Google Fonts) and its stock media (this replaces
# the Vercel snapshots). linux/arm64 and linux/amd64.
#
# Build from era-ai/ (the context needs sandbox/):
#   docker buildx build --platform linux/arm64,linux/amd64 -f box/image/Dockerfile -t era-box:latest .
#   docker build -f box/image/Dockerfile -t era-box:latest .                 (this machine's platform only)
#
# Docker runner: started with a read-only root, as uid 10001, with `render` or `transcribe` as the command.
# Modal (box/modal/app.py) builds it with RUN_AS=root (Modal adds its own layers after this file) and runs each
# job's process as uid 10001 itself.
FROM node:22-bookworm-slim

ARG WHISPER_MODELS="small medium"
ARG RUN_AS=10001:10001
ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HF_HUB_OFFLINE=1 \
    HF_HUB_DISABLE_TELEMETRY=1 \
    MODEL_DIR=/opt/era-models \
    VENV=/opt/era-transcribe \
    NODE_ENV=production \
    HOME=/work \
    TMPDIR=/tmp

# Python for the transcriber; libGL/glib for OpenCV (scene detection); CA certificates for HTTPS.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl python3 python3-venv libgl1 libglib2.0-0 \
 && rm -rf /var/lib/apt/lists/*

# ── Transcription: faster-whisper (CTranslate2, CPU int8; aarch64 and x86-64 wheels), models cached in /opt/era-models.
COPY sandbox/transcribe/requirements.txt sandbox/transcribe/setup.sh /opt/era-transcribe-src/
# + on x86-64, CUDA 12 cuBLAS / cuDNN 9 wheels, so the same faster-whisper runs float16 on Era Box's GPU (CPU elsewhere).
RUN HOME=/root WHISPER_MODELS="$WHISPER_MODELS" HF_HUB_OFFLINE=0 /opt/era-transcribe-src/setup.sh \
 && { [ "$(uname -m)" != x86_64 ] || /opt/era-transcribe/bin/pip install --quiet --no-cache-dir "nvidia-cublas-cu12==12.*" "nvidia-cudnn-cu12==9.*"; } \
 && rm -rf /root/.cache /opt/era-transcribe-src \
 && find /opt/era-transcribe -name '__pycache__' -prune -exec rm -rf {} +
COPY sandbox/transcribe/transcribe.py /opt/era-transcribe-app/transcribe.py

# ── Render: Chrome's libraries, Remotion + ffmpeg-static (pinned in sandbox/render/package.json), Chrome Headless Shell
# (ensureBrowser picks Google's x86-64 build or Remotion's Linux arm64 build) and the prebuilt composition bundle.
COPY sandbox/render/package.json sandbox/render/setup.sh sandbox/render/render.mjs sandbox/render/launch-audio.mjs sandbox/render/launch-moves.mjs /opt/era-render-src/
COPY sandbox/render/src/ /opt/era-render-src/src/
RUN HOME=/root APP=/opt/era-render /opt/era-render-src/setup.sh \
 && node -e "const f=require('/opt/era-render/node_modules/ffmpeg-static'); if(!f||!require('fs').existsSync(f)) process.exit(1); console.log('ffmpeg', f)" \
 && rm -rf /opt/era-render-src /root/.npm /root/.cache /var/lib/apt/lists/* /tmp/* \
 && chmod -R a+rX /opt/era-render /opt/era-models /opt/era-transcribe /opt/era-transcribe-app

COPY box/image/render.sh /usr/local/bin/render
COPY box/image/transcribe.sh /usr/local/bin/transcribe
RUN chmod 0755 /usr/local/bin/render /usr/local/bin/transcribe \
 && groupadd -g 10001 erabox && useradd -u 10001 -g 10001 -M -d /work -s /usr/sbin/nologin erabox \
 && mkdir -p /work && chown 10001:10001 /work

USER ${RUN_AS}
WORKDIR /work
CMD ["render"]
