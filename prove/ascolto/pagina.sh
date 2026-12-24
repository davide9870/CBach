#!/bin/bash
# Uso: prove/ascolto/pagina.sh
# Prepara in uscita/ascolta la pagina per ascoltare a mano gli esempi del kit.
set -e
cd "$(dirname "$0")/../.."; bash compila/web.sh
rm -rf uscita/ascolta; cp -R uscita/web uscita/ascolta; cp prove/ascolto/ascolta.html uscita/ascolta/index.html
mkdir uscita/ascolta/esempi; cp kit-max/esempi/{roll,score}-?-*.txt uscita/ascolta/esempi/
echo "Pagina pronta in uscita/ascolta"
