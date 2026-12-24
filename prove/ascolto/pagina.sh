#!/bin/bash
# Uso: prove/ascolto/pagina.sh
# Prepara in uscita/ascolta la pagina vera con in più gli esempi del kit, per provarla a mano.
set -e
cd "$(dirname "$0")/../.."; bash compila/web.sh
rm -rf uscita/ascolta; cp -R uscita/web uscita/ascolta
mkdir uscita/ascolta/esempi; cp kit-max/esempi/{roll,score}-?-*.txt uscita/ascolta/esempi/; cp prove/ascolto/esempi.js uscita/ascolta/
sed -i.bak -e 's#<title>bach</title>#<title>Ascolto di roll e score</title>\n<meta name="claude:search" content="Pagina di prova di bach.roll e bach.score nel browser: esempi da aprire, note da modificare con mouse e tastiera, inspector, messaggi, Play, Stop, Loop e scelta del suono.">#' -e 's#</html>#<script type="module" src="esempi.js"></script>\n</html>#' uscita/ascolta/index.html; rm uscita/ascolta/index.html.bak
echo "Pagina pronta in uscita/ascolta"
