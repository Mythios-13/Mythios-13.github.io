#!/bin/sh
# Builds dist/index.html: engine to WebAssembly, then everything into one file.
# SITE_URL=https://example.com ./build.sh adds the link-preview picture.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="${BLOOD_CC:-/opt/homebrew/opt/llvm/bin/clang}"
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-/opt/homebrew/opt/lld/bin/wasm-ld}"
mkdir -p dist build
blood build lumen.engine.root --emit cdylib --target wasm32-unknown-unknown -o build/lumen.wasm
unset BLOOD_CC
blood run
cp skills/lumen-custom-code/SKILL.md dist/lumen-SKILL.md
chmod 644 dist/index.html dist/lumen-SKILL.md
