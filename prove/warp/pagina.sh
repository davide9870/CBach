#!/bin/bash
# Uso: prove/warp/pagina.sh
# Prepara in uscita/warp la pagina per provare a mano il warp: solo il roll, con gli esempi del kit.
set -e
cd "$(dirname "$0")/../.."; bash prove/ascolto/pagina.sh
rm -rf uscita/warp; cp -R uscita/ascolta uscita/warp; cp prove/warp/pagina.js uscita/warp/
sed -i.bak -e 's#<title>.*</title>#<title>Warp del roll</title>#' -e 's#content="[^"]*pagina di prova[^"]*"#content="Pagina di prova del warp in bach.roll."#I' \
  -e 's#</html>#<script type="module" src="pagina.js"></script>\n</html>#' uscita/warp/index.html; rm uscita/warp/index.html.bak
echo "Pagina pronta in uscita/warp"
