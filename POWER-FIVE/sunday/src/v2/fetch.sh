#!/bin/bash
# Downloads the stock clips listed in production/FOOTAGE-SOURCES.csv (column 1 = local file, column 4 = file URL) if they are not on disk.
cd "$(dirname "$0")"; mkdir -p ../../assets/stock
tail -n +2 ../../production/FOOTAGE-SOURCES.csv | while IFS=, read -r f id page url rest; do [ -s ../../assets/stock/$f ] || curl -sS -L -m 300 -A "Mozilla/5.0" -o ../../assets/stock/$f "$url"; done
