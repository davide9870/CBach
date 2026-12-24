#!/bin/bash
# Uso: compila/compila.sh nativo|wasm   (clang richiesto; per wasm scarica wasi-sdk 24)
# Compila bach.roll, bach.score e la libreria comune. NON collega ancora nulla.
set -e
cd "$(dirname "$0")/.."; T=${1:-nativo}; mkdir -p esterni "uscita/$T"
prendi() { [ -d "esterni/$1" ] || { git init -q "esterni/$1"; git -C "esterni/$1" fetch -q --depth 1 "$2" "$3"; git -C "esterni/$1" checkout -q FETCH_HEAD; [ "$1" != bach ] || for p in modifiche-bach/*.patch; do git -C esterni/bach apply "$PWD/$p"; done; }; }
prendi bach https://github.com/bachfamily/bach.git 73c6e574ff15ad84c9e8b4de2c416fd7e16aaad2
prendi sdk https://github.com/Cycling74/max-sdk-base.git c03a2922a2a8ff149165a1e2ea134e9321d6e202
CXX=clang++; EXTRA=""
if [ "$T" = wasm ]; then
  W=wasi-sdk-24.0-x86_64-linux
  [ -d "esterni/$W" ] || curl -sL "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-24/$W.tar.gz" | tar xz -C esterni
  CXX="esterni/$W/bin/clang++"; EXTRA="--target=wasm32-wasi -Os -fexceptions -mllvm -wasm-enable-sjlj"
fi
export CXX EXTRA T
uno() { b=$(basename "$1"); I=esterni/sdk/c74support
  $CXX $EXTRA -std=c++17 -x c++ -w -fpermissive -fms-extensions -DBACH_MAX=1 -D__cdecl= -Dbach_jn=jn '-DBACH_VERSION="0.8"' '-DBACH_LLLL_VERSION="1"' -DLINUX_VERSION=1 -DC74_X64=1 -Icompila/finti-include -I$I/max-includes -I$I/msp-includes -I$I/jit-includes -Iesterni/bach/source/commons -include cstring -include typeinfo -include math.h -include ext.h -c "esterni/bach/source/$1" -o "uscita/$T/$b.o" -ferror-limit=0 > "uscita/$T/$b.log" 2>&1 && echo "ok     $1" || echo "ERRORE $1"; }
export -f uno
xargs -a compila/file.txt -P "$(nproc)" -I{} bash -c 'uno {}' | sort > "uscita/$T/esito.txt"
grep ERRORE "uscita/$T/esito.txt" || true
echo "$T: $(grep -c ^ok "uscita/$T/esito.txt") file su $(wc -l < compila/file.txt)"
