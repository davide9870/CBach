#!/bin/bash
# Uso: prove/prova.sh [nativo|wasm]   (senza nulla: tutti e due, insieme)
# 1. compila tutto  2. controlla che collegando manchino solo funzioni di Max note
# 3. esegue prove/librerie.cpp. Finisce con errore se qualcosa non va.
cd "$(dirname "$0")/.."
if [ -z "$1" ]; then
  bash compila/compila.sh scarica || exit 1
  mkdir -p uscita; bash "$0" nativo > uscita/prova-nativo.txt 2>&1 & A=$!; bash "$0" wasm > uscita/prova-wasm.txt 2>&1 & B=$!
  E=0; wait $A || E=1; wait $B || E=1; cat uscita/prova-nativo.txt uscita/prova-wasm.txt; exit $E
fi
set -e; T=$1; echo "== $T"; bash compila/compila.sh "$T"; . compila/opzioni.sh; U=uscita/$T/prove; mkdir -p "$U"

echo 'int main(){}' > "$U/vuoto.cpp"
[ "$T" = wasm ] && L="-Wl,--error-limit=0"
# Il collegamento completo è lento: si rifà solo se la libreria è cambiata.
[ "$U/collega.log" -nt "uscita/$T/libbach.a" ] || LC_ALL=C $CXX $COMUNI "$U/vuoto.cpp" -Wl,--no-gc-sections -Wl,--whole-archive "uscita/$T/libbach.a" -Wl,--no-whole-archive $L -o "$U/tutto.js" > "$U/collega.log" 2>&1 || true
if grep -iE "multiple definition|duplicate symbol" "$U/collega.log"; then echo "ERRORE nomi doppi: vedi compila/moduli.h"; exit 1; fi
sed -nE "s/.*undefined reference to .(.*)'$/\1/p; s/.*undefined symbol: (.*)$/\1/p" "$U/collega.log" | sort -u > "$U/mancanti.txt"
# In nativo «error» manca dall'elenco perché la libreria di Linux ne ha una sua, diversa.
IGNOTE=$(grep -v '^#' doc/funzioni-max.txt compila/funzioni-in-piu.txt -h | sort -u | comm -23 "$U/mancanti.txt" -)
N=$(wc -l < "$U/mancanti.txt")
[ "$N" -gt 200 ] || { echo "ERRORE il collegamento non è arrivato in fondo: $U/collega.log"; exit 1; }
[ -z "$IGNOTE" ] || { echo "ERRORE funzioni mancanti fuori elenco:"; echo "$IGNOTE"; exit 1; }
echo "ok     collegamento: mancano solo $N funzioni di Max, tutte in elenco"

for f in max-minimo librerie; do $CXX $OPZIONI -c prove/$f.cpp -o "$U/$f.o"; done
if [ "$T" = wasm ]; then
  # Emscripten dà già un errore con il nome a chi chiama una funzione che manca.
  $CXX $COLLEGA "$U"/{max-minimo,librerie}.o uscita/wasm/libbach.a -sERROR_ON_UNDEFINED_SYMBOLS=0 -o "$U/librerie.js" > "$U/librerie.log" 2>&1 || { cat "$U/librerie.log"; exit 1; }
  node "$U/librerie.js"
else
  { echo '#include <stdio.h>'; echo '#include <stdlib.h>'
    while read -r s; do case $s in
      _*) echo "extern \"C\" __attribute__((weak)) void *$s[64]; void *$s[64];";;
      *) echo "extern \"C\" __attribute__((weak)) void $s(){ fprintf(stderr,\"manca la funzione di Max: $s\\n\"); abort(); }";; esac; done < "$U/mancanti.txt"; } > "$U/sostituti.cpp"
  $CXX -w -fno-builtin -c "$U/sostituti.cpp" -o "$U/sostituti.o"
  $CXX $COLLEGA "$U"/{max-minimo,librerie,sostituti}.o uscita/nativo/libbach.a -o "$U/librerie"
  "$U/librerie"
fi
