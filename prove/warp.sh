#!/bin/bash
# Uso: prove/warp.sh
# Prova il warp: i dati (prove/warp/dati.mjs), poi marker, mouse e tasto W nella pagina (prove/warp/gesti.mjs).
# Serve playwright per Node.
set -e
cd "$(dirname "$0")/.."; bash compila/web.sh; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
node prove/warp/dati.mjs; node prove/warp/gesti.mjs
