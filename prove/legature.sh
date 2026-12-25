#!/bin/bash
# Uso: prove/legature.sh     Tutte le prove del Filo 6L. Servono clang, emscripten, node e playwright.
# Il suono si prova da solo: con altri browser al lavoro le note arrivano tardi.
set -e
cd "$(dirname "$0")/.."; bash compila/motore.sh nativo; T=nativo; . compila/opzioni.sh
$CXX -std=c++17 $COLLEGA prove/legature/ponte.cpp uscita/nativo/libmotore.a -o uscita/nativo/motore/legature
uscita/nativo/motore/legature 2>/dev/null
bash compila/web.sh; node prove/legature/pagina-vera.mjs
bash prove/legature/pagina.sh; node prove/legature/suono.mjs
R=$(mktemp -d); p=()
node prove/legature/dati.mjs > $R/dati & p+=($!); node prove/legature/xml.mjs > $R/xml & p+=($!)
node prove/legature/pagina.mjs pixel > $R/pixel & p+=($!); node prove/legature/pagina.mjs gesti > $R/gesti & p+=($!)
male=0; for q in ${p[@]}; do wait $q || male=1; done; cat $R/*; rm -r $R; exit $male
