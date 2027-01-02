#!/bin/sh
# The tests of components (tests/components): they hold JSX, which node cannot read by itself, so they are bundled first.
set -e
cd "$(dirname "$0")/.."
out=node_modules/.cache/component-tests
rm -rf "$out"
npx --no-install esbuild tests/components/*.test.ts --bundle --platform=node --format=cjs --jsx=automatic --packages=external --outdir="$out" --log-level=warning --alias:@=./src
for f in "$out"/*.js; do node "$f"; done  # (node --test looks at nothing inside node_modules)
