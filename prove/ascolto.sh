#!/bin/bash
# Uso: prove/ascolto.sh
# Prova l'ascolto: i comandi del ponte in nativo, poi il suono vero nel browser,
# registrato e misurato. Serve Playwright con Chromium. Dura circa un minuto e mezzo.
set -e
cd "$(dirname "$0")/.."; bash compila/motore.sh nativo; T=nativo; . compila/opzioni.sh
$CXX -std=c++17 $COLLEGA prove/ascolto/ponte.cpp uscita/nativo/libmotore.a -o uscita/nativo/motore/ascolto
uscita/nativo/motore/ascolto 2>/dev/null
bash compila/web.sh; node prove/ascolto/prova.mjs
