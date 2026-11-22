# syntax=docker/dockerfile:1
# Era Box render-only image: Chrome's libraries, Remotion + ffmpeg-static (pinned in sandbox/render/package.json),
# Chrome Headless Shell and the prebuilt composition bundle. No Python venv, Whisper models or CUDA wheels (those are
# in box/image/transcribe.Dockerfile), so it is a fraction of the full job image (box/image/Dockerfile) and a render
# container starts much sooner. Same paths as the full image (/opt/era-render, /usr/local/bin/render).
# Modal (box/modal/app.py) builds it with RUN_AS=root and adds its own Python; it runs each job's process as uid 10001.
FROM node:22-bookworm-slim

ARG RUN_AS=10001:10001
ENV DEBIAN_FRONTEND=noninteractive \
    NODE_ENV=production \
    HOME=/work \
    TMPDIR=/tmp

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

COPY sandbox/render/package.json sandbox/render/setup.sh sandbox/render/render.mjs sandbox/render/launch-audio.mjs sandbox/render/launch-moves.mjs /opt/era-render-src/
COPY sandbox/render/src/ /opt/era-render-src/src/
RUN HOME=/root APP=/opt/era-render /opt/era-render-src/setup.sh \
 && node -e "const f=require('/opt/era-render/node_modules/ffmpeg-static'); if(!f||!require('fs').existsSync(f)) process.exit(1); console.log('ffmpeg', f)" \
 && rm -rf /opt/era-render-src /root/.npm /root/.cache /var/lib/apt/lists/* /tmp/* \
 && chmod -R a+rX /opt/era-render

COPY box/image/render.sh /usr/local/bin/render
RUN chmod 0755 /usr/local/bin/render \
 && groupadd -g 10001 erabox && useradd -u 10001 -g 10001 -M -d /work -s /usr/sbin/nologin erabox \
 && mkdir -p /work && chown 10001:10001 /work

USER ${RUN_AS}
WORKDIR /work
CMD ["render"]
