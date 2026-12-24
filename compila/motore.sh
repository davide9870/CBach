#!/bin/bash
# Uso: compila/motore.sh nativo|wasm
# Compila bach (compila.sh), il finto Max e il ponte in un'unica libreria,
# uscita/<modo>/libmotore.a. Si collega così, dopo ". compila/opzioni.sh":
#   $CXX $COLLEGA mio.o uscita/$T/libmotore.a -o programma
# Chi usa il motore include solo ponte/ponte.h.
set -e
cd "$(dirname "$0")/.."; T=${1:-nativo}; bash compila/compila.sh "$T"; . compila/opzioni.sh
M=uscita/$T/motore; mkdir -p "$M"
F=$(cat compila/opzioni.sh finto-max/*.h finto-max/*.inc ponte/*.h | sha256sum | cut -c1-16)
[ "$(cat "$M/firma" 2>/dev/null)" = "$F" ] || { rm -f "$M"/*.o; echo "$F" > "$M/firma"; }
export CXX OPZIONI M
uno() { local o; o="$M/$(basename "$1").o"; [ "$o" -nt "$1" ] || $CXX $OPZIONI -c "$1" -o "$o" || { rm -f "$o"; echo "ERRORE $1"; return 1; }; }
export -f uno
ls finto-max/*.cpp ponte/*.cpp | xargs -P "$(nproc)" -I{} bash -c 'uno {}'
L=uscita/$T/libmotore.a; [ -f "$L" ] && [ -z "$(find "$M" -name '*.o' -newer "$L")" ] && [ "$L" -nt "uscita/$T/libbach.a" ] && exit 0
rm -f "$L"; $AR rcs "$L" "$M"/*.o "uscita/$T"/*.o
