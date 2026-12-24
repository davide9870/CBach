#!/bin/bash
# Uso: prove/gesti.sh [nativo|wasm]
# Prova tasti, mouse, menu, testo e inspector con i copioni di prove/gesti/*.txt.
# Finisce con un errore se una riga non va. Il formato dei copioni è in prove/gesti/roll.txt.
cd "$(dirname "$0")/.."; T=${1:-nativo}; . compila/opzioni.sh
bash compila/motore.sh $T || exit 1
D=uscita/$T/motore; ESEGUI=
if [ $T = wasm ]; then P=$D/gesti.cjs; ESEGUI=node; COLLEGA="$COLLEGA -sNODERAWFS=1"; else P=$D/gesti; fi
if [ ! $P -nt uscita/$T/libmotore.a ] || [ ! $P -nt prove/gesti.cpp ] || [ ! $P -nt ponte/ponte.h ]; then
  $CXX -std=c++17 $COLLEGA prove/gesti.cpp uscita/$T/libmotore.a -o $P || exit 1
fi
R=$(mktemp -d); male=0
for f in prove/gesti/*.txt; do ($ESEGUI $P $f > $R/$(basename $f); echo $? > $R/$(basename $f).stato) & done; wait
for f in prove/gesti/*.txt; do
  n=$(basename $f); echo "== $n"; grep -v '^ok \|^bach : init' $R/$n
  [ "$(cat $R/$n.stato)" = 0 ] || { male=1; echo "NON PASSATA: $n (stato $(cat $R/$n.stato))"; }
done
rm -r $R; exit $male
