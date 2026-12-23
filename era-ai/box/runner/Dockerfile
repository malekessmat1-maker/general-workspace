# Era Box runner: a small Node service (no npm dependencies) that starts one era-box container per job.
# It is the only component with the Docker socket. Build from era-ai/box/runner:
#   docker build -t era-box-runner era-ai/box/runner
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json sign.mjs jobs.mjs docker.mjs store.mjs server.mjs ./
# Runs as root inside its container: it needs the Docker socket (root-equivalent either way) and writes job
# inputs into ERA_BOX_JOBS_DIR. Run it read-only with all capabilities dropped (docs/era-box.md).
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server.mjs"]
