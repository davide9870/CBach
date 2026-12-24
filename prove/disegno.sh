#!/bin/bash
# Uso: prove/disegno.sh
# 1. I segni che bach disegna per gli 8 esempi sono gli stessi in nativo e in WebAssembly.
# 2. Le 8 immagini della pagina, in Chromium, coincidono con quelle di Max.
# 3. Con Bravura ogni segno musicale degli esempi ha il suo corrispondente.
# Serve playwright per Node. Le immagini restano in uscita/immagini.
set -e
cd "$(dirname "$0")/.."; mkdir -p uscita/immagini; S=uscita/immagini/segni
bash compila/motore.sh nativo; bash compila/web.sh
(T=nativo; . compila/opzioni.sh; $CXX -std=c++17 $COLLEGA prove/disegno/segni.cpp uscita/nativo/libmotore.a -o $S && $S kit-max 2>/dev/null > $S-nativo.txt) &
(T=wasm; . compila/opzioni.sh; $CXX -std=c++17 $COLLEGA -sNODERAWFS=1 prove/disegno/segni.cpp uscita/wasm/libmotore.a -o $S.js 2>/dev/null && node $S.js kit-max 2>/dev/null > $S-wasm.txt) &
node prove/disegno/disegno.mjs; FONT_NOTE=Bravura node prove/disegno/disegno.mjs uscita/immagini/bravura; wait
grep ERRORE $S-nativo.txt && exit 1
sed '1,/^== .* Bravura$/d' $S-nativo.txt | grep "^testo November" && { echo "ERRORE segni senza Bravura"; exit 1; }
cmp $S-nativo.txt $S-wasm.txt && echo "ok     $(wc -l < $S-nativo.txt) segni uguali in nativo e in WebAssembly"
