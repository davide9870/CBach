#!/bin/bash
# Uso: prove/motore.sh [nativo|wasm] [cartella kit-max]
# Compila il motore ed esegue prove/motore.cpp. Con la cartella del kit apre anche
# gli 8 esempi e li confronta con quelli salvati da Max, se ci sono.
set -e
cd "$(dirname "$0")/.."; T=${1:-nativo}; bash compila/motore.sh "$T"; . compila/opzioni.sh
P=uscita/$T/motore/prova; E=
# In Node la prova legge e scrive file veri: serve solo qui.
[ "$T" = wasm ] && { P=$P.js; E="-sNODERAWFS=1"; }
$CXX -std=c++17 $COLLEGA $E prove/motore.cpp "uscita/$T/libmotore.a" -o "$P"
[ "$T" = wasm ] && P="node $P"
$P 2>/dev/null
[ -z "$2" ] || $P kit "$2" 2>/dev/null
