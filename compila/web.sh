#!/bin/bash
# Uso: compila/web.sh
# Mette la pagina completa in uscita/web/. Va aperta da un server, per esempio
#   python3 -m http.server -d uscita/web
# I file .js e .html stanno in web/ e si copiano così come sono.
set -e
cd "$(dirname "$0")/.."; bash compila/motore.sh wasm; T=wasm; . compila/opzioni.sh
D=uscita/web; mkdir -p "$D/font" "$D/risorse"
if [ ! "$D/motore-wasm.mjs" -nt uscita/wasm/libmotore.a ] || [ ! "$D/motore-wasm.mjs" -nt web/adattatore.cpp ] || [ ! "$D/motore-wasm.mjs" -nt compila/web.sh ]; then
  $CXX -std=c++17 $COLLEGA -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker -sFORCE_FILESYSTEM=1 \
    -sEXPORTED_RUNTIME_METHODS=FS,HEAPU8,HEAPF64 --no-entry web/adattatore.cpp "uscita/$T/libmotore.a" -o "$D/motore-wasm.mjs"
fi
(cd web && find . -type f ! -name '*.cpp' ! -path '*/prova/*' -exec cp --parents -t "../$D" {} +)
mkdir -p "$D/script"; cp script/*.js "$D/script/"
cp "esterni/bach/fonts/November for bach.otf" "$D/font/"
cp esterni/bach/source/resources/{cursors,icons}/*.png "$D/risorse/"
(cd "$D/risorse" && ls *.png | sed 's/\.png$//; s/.*/"&"/' | paste -sd, | sed 's/.*/[&]/' > elenco.json)
bash compila/suoni.sh; cp -r esterni/suoni/{sc,piano} "$D/"
python3 strumenti/estrai-riferimento.py esterni/bach "$D/riferimento.json"   # per i pannelli
echo "Pagina pronta in $D"
