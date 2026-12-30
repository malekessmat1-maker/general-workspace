#!/bin/sh
# Backs up the engine's folder while the service runs, and restores it into a new folder: every file is compared by its hash.
#   EPOCH_DIR=... ERA_STACK_HOME=... PY=... TO=/an/empty/folder sh backup.sh
set -e
cd "$EPOCH_DIR"; export PYTHONPATH=src
"$PY" -m genesis.ops backup "$ERA_STACK_HOME/genesis" "$TO"
"$PY" -m genesis.ops restore "$TO"/genesis-*.tar.gz "$TO/back"
