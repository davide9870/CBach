#!/bin/bash
# Uso: prove/warp.sh
# Prova il warp: i dati (prove/warp/dati.mjs), poi marker, mouse e tasto W nella pagina (prove/warp/gesti.mjs).
# Serve playwright per Node.
set -e
cd "$(dirname "$0")/.."; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
bash prove/warp/pagina.sh; node prove/warp/dati.mjs; node prove/warp/gesti.mjs
bash prove/legature/pagina.sh; node prove/warp/legature.mjs   # insieme alle legature
