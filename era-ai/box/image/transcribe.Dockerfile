# syntax=docker/dockerfile:1
# Era Box transcription-only image: faster-whisper (GPU float16 with the CUDA 12 cuBLAS / cuDNN 9 wheels, CPU int8
# otherwise), scene detection and the cached models. No Node, Chrome or Remotion, so it is a fraction of the full
# job image (box/image/Dockerfile) and render changes never rebuild it: a GPU container starts much sooner.
# Same paths as the full image (/opt/era-transcribe, /opt/era-models, /usr/local/bin/transcribe).
FROM python:3.11-slim-bookworm

ARG WHISPER_MODELS="small medium"
ARG RUN_AS=10001:10001
ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HF_HUB_OFFLINE=1 \
    HF_HUB_DISABLE_TELEMETRY=1 \
    MODEL_DIR=/opt/era-models \
    VENV=/opt/era-transcribe \
    HOME=/work \
    TMPDIR=/tmp

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl libgl1 libglib2.0-0 \
 && rm -rf /var/lib/apt/lists/*

COPY sandbox/transcribe/requirements.txt sandbox/transcribe/setup.sh /opt/era-transcribe-src/
RUN HOME=/root WHISPER_MODELS="$WHISPER_MODELS" HF_HUB_OFFLINE=0 /opt/era-transcribe-src/setup.sh \
 && /opt/era-transcribe/bin/pip install --quiet --no-cache-dir "nvidia-cublas-cu12==12.*" "nvidia-cudnn-cu12==9.*" \
 && rm -rf /root/.cache /opt/era-transcribe-src \
 && find /opt/era-transcribe -name '__pycache__' -prune -exec rm -rf {} + \
 && chmod -R a+rX /opt/era-models /opt/era-transcribe
COPY sandbox/transcribe/transcribe.py /opt/era-transcribe-app/transcribe.py
COPY box/image/transcribe.sh /usr/local/bin/transcribe
RUN chmod 0755 /usr/local/bin/transcribe && chmod -R a+rX /opt/era-transcribe-app \
 && groupadd -g 10001 erabox && useradd -u 10001 -g 10001 -M -d /work -s /usr/sbin/nologin erabox \
 && mkdir -p /work && chown 10001:10001 /work

USER ${RUN_AS}
WORKDIR /work
CMD ["transcribe"]
