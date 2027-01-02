#!/bin/sh
# Era Box: render one job. Inputs in /job (read-only): spec.json and assets/. Scratch in /work.
set -eu
mkdir -p "${TMPDIR:-/tmp}" "${WORK_DIR:-/work/run}"
export SPEC_PATH="${SPEC_PATH:-/job/spec.json}" BUNDLE_COPY="${BUNDLE_COPY:-1}"
cd /opt/era-render
exec node render.mjs "$@"
