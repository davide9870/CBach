#!/bin/bash
# Uso: prove/crash.sh [nativo|controllo|wasm] [noti|casi|singoli|attributi|contenuto|sequenze|ripulite|uguali]...
# Crash test dei messaggi: compila il motore ed esegue le parti chieste (senza, tutte).
# "controllo" è il nativo che si ferma al primo accesso sbagliato alla memoria.
# I risultati sono in uscita/crash/<modo>/<parte>.json. SEQUENZE e SEME cambiano quelle a caso.
set -e
cd "$(dirname "$0")/.."; T=${1:-nativo}; shift || true; bash compila/motore.sh "$T"; . compila/opzioni.sh
M=uscita/$T/motore; P=$M/crash; E=
[ "$T" = wasm ] && { P=$P.js; E="-sNODERAWFS=1 -sEXIT_RUNTIME=1"; }
$CXX -std=c++17 $COLLEGA $E prove/crash.cpp "uscita/$T/libmotore.a" -o "$P"
[ -f uscita/riferimento.json ] || python3 strumenti/estrai-riferimento.py esterni/bach uscita/riferimento.json
S=$M/crash-senza-filtro; [ "$T" = wasm ] && S=$S.js
# In una cartella a parte: motore.sh mette nella libreria ogni .o che trova accanto agli altri.
mkdir -p "$M/crash-test"; $CXX $OPZIONI -c prove/senza-filtro.cpp -o "$M/crash-test/senza-filtro.o"
$CXX -std=c++17 $COLLEGA $E prove/crash.cpp "$M/crash-test/senza-filtro.o" "uscita/$T/libmotore.a" -o "$S"
[ $# -gt 0 ] || set -- noti casi contenuto sequenze ripulite uguali attributi singoli
mkdir -p "uscita/crash/$T"
for parte in "$@"; do
  # Senza il filtro del ponte il test deve ritrovare da solo i due crash già noti.
  prog=$P; [ "$parte" = noti ] && prog=$S
  python3 prove/crash.py "$parte" "$prog" "uscita/crash/$T" "${SEQUENZE:-12000}" "${SEME:-1}"
done
