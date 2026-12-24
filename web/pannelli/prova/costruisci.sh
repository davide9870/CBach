#!/bin/bash
# Uso: web/pannelli/prova/costruisci.sh
# Prepara ciò che serve per provare i pannelli da soli: il motore in WebAssembly
# e il riferimento, in uscita/wasm/pannelli/.
set -e
cd "$(dirname "$0")/../../.."; T=wasm; bash compila/motore.sh wasm; . compila/opzioni.sh
U=uscita/wasm/pannelli; mkdir -p "$U"
python3 strumenti/estrai-riferimento.py esterni/bach "$U/riferimento.json"
[ "$U/motore.mjs" -nt uscita/wasm/libmotore.a ] && [ "$U/motore.mjs" -nt web/pannelli/prova/aggancio.cpp ] && exit 0
$CXX -std=c++17 $COLLEGA -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,node -sINVOKE_RUN=0 \
  -sEXPORTED_RUNTIME_METHODS=cwrap,UTF8ToString --no-entry \
  web/pannelli/prova/aggancio.cpp uscita/wasm/libmotore.a -o "$U/motore.mjs"
