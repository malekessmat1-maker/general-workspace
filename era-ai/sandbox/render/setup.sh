#!/usr/bin/env bash
# Installs Era's renderer into a sandbox (or any x86-64 Linux box with Node 20+): Chrome's system
# libraries, Remotion + ffmpeg (pinned in package.json), Chrome Headless Shell, and a bundle of the
# composition, so a snapshot of the result starts renders without downloading anything.
#   APP  where the renderer lives (default /opt/era-render)
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
APP="${APP:-/opt/era-render}"

# Chrome's shared libraries. The default sandbox image is Ubuntu; Amazon Linux (dnf) is handled too.
if command -v apt-get >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  pick() { for c in "$@"; do if apt-cache show "$c" >/dev/null 2>&1; then echo "$c"; return; fi; done; }
  PKGS=""
  for alts in "libnss3" "libdbus-1-3" "libatk1.0-0t64 libatk1.0-0" "libatk-bridge2.0-0t64 libatk-bridge2.0-0" "libcups2t64 libcups2" \
              "libdrm2" "libxkbcommon0" "libxcomposite1" "libxdamage1" "libxfixes3" "libxrandr2" "libgbm1" "libasound2t64 libasound2" \
              "libpango-1.0-0" "libcairo2" "fonts-noto-color-emoji" "fonts-liberation"; do
    p="$(pick $alts)"; [ -n "$p" ] && PKGS="$PKGS $p"
  done
  # shellcheck disable=SC2086
  apt-get install -y -qq --no-install-recommends $PKGS >/dev/null
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y -q nss atk at-spi2-atk cups-libs libdrm libXcomposite libXdamage libXrandr mesa-libgbm alsa-lib pango gtk3 patchelf zstd binutils
fi

mkdir -p "$APP"
cp -r "$SRC/." "$APP/"
cd "$APP"
npm install --no-audit --no-fund --omit=dev --loglevel=error

# The speaker cut-out (src/cutout.mjs): ONNX Runtime's CPU library for this machine only (its GPU providers and other
# platforms' builds are ~500 MB we never load) and the small U²-Net person model (Apache-2.0). Optional: without
# either, cut-out scenes are drawn as word cards.
ORT="node_modules/onnxruntime-node/bin/napi-v6"
ORT_LINUX="$ORT/linux/$(node -p process.arch)"  # x64, or arm64 (Apple silicon, AWS Graviton, Ampere)
if [ -d "$ORT" ]; then
  find "$ORT" -mindepth 2 -maxdepth 2 -type d ! -path "$ORT_LINUX" -exec rm -rf {} + 2>/dev/null || true
  rm -f "$ORT_LINUX"/libonnxruntime_providers_cuda.so "$ORT_LINUX"/libonnxruntime_providers_tensorrt.so
fi
mkdir -p models
U2="models/u2netp.onnx"
if [ ! -f "$U2" ] && curl -fsSL --retry 3 -o "$U2.part" https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx \
   && echo "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8  $U2.part" | sha256sum -c --status; then
  mv "$U2.part" "$U2"
else
  rm -f "$U2.part"
fi
# MODNet (portrait matting, Apache-2.0, github.com/ZHKKKe/MODNet; the ONNX export on huggingface.co/Xenova/modnet):
# the cut-out's sharper second pass. Optional, like U²-Net.
MN="models/modnet.onnx"
if [ ! -f "$MN" ] && curl -fsSL --retry 3 -o "$MN.part" https://huggingface.co/Xenova/modnet/resolve/main/onnx/model.onnx \
   && echo "07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9  $MN.part" | sha256sum -c --status; then
  mv "$MN.part" "$MN"
else
  rm -f "$MN.part"
fi
if [ -f "$U2" ] && [ -d "$ORT_LINUX" ]; then echo "cutout: ready$([ -f "$MN" ] && echo ", sharp pass on")"; else echo "cutout: unavailable (scenes fall back to word cards)"; fi

# Remotion's compositor needs glibc 2.35+. Amazon Linux 2023 has 2.34: give the binary its own glibc
# (the same fix @remotion/vercel applies). Ubuntu images are new enough and skip this.
GLIBC="$(getconf GNU_LIBC_VERSION 2>/dev/null | grep -oE '[0-9]+\.[0-9]+' | head -1)"
[ -n "$GLIBC" ] || GLIBC="$(ldd --version 2>/dev/null | head -1 | grep -oE '[0-9]+\.[0-9]+' | tail -1 || true)"
[ -n "$GLIBC" ] || GLIBC=0
if [ "$(printf '%s\n2.35\n' "$GLIBC" | sort -V | head -1)" != "2.35" ]; then
  BIN="$(find -L node_modules/@remotion -path '*compositor-linux-x64-gnu*' -name remotion -type f | head -1)"
  mkdir -p /opt/glibc235 && cd /tmp
  curl -fsSL -o libc6.deb https://launchpadlibrarian.net/612471225/libc6_2.35-0ubuntu3.1_amd64.deb || curl -fsSL -o libc6.deb https://remotion.media/libc6_2.35-0ubuntu3.1_amd64.deb
  ar x libc6.deb && zstd -q -d data.tar.zst -o data.tar && tar xf data.tar -C /opt/glibc235 --strip-components=1
  rm -f libc6.deb data.tar data.tar.zst control.tar.zst debian-binary
  cd "$APP"
  patchelf --set-interpreter /opt/glibc235/lib/x86_64-linux-gnu/ld-linux-x86-64.so.2 --force-rpath \
    --set-rpath '/opt/glibc235/lib/x86_64-linux-gnu:$ORIGIN' "$BIN"
fi

node -e "import('@remotion/renderer').then((r) => r.ensureBrowser()).then(() => console.log('browser ready'))"
node render.mjs --bundle-only
