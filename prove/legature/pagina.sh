#!/bin/bash
# Uso: prove/legature/pagina.sh
# Prepara in uscita/legature la pagina vera con le legature e alcuni esempi, per provarle a mano.
set -e
cd "$(dirname "$0")/../.."; bash compila/web.sh
rm -rf uscita/legature; cp -R uscita/web uscita/legature; cp prove/legature/esempi.js uscita/legature/esempi-legature.js
# La pagina di prova crea le legature da sé, con i suoi esempi: si toglie il collegamento della pagina vera.
sed -i.bak -e '/creaLegaturePagina/d' -e '/Object.assign(window, creaWarpPagina/d' uscita/legature/index.html; rm uscita/legature/index.html.bak
sed -i.bak -e 's#<title>bach</title>#<title>Legature di portamento</title>\n<meta name="claude:search" content="Pagina di prova delle legature di portamento in bach.roll e bach.score: tasto S, archi, ascolto legato, sovrapposizione e soglia del vuoto.">#' -e 's#</html>#<script type="module" src="esempi-legature.js"></script>\n</html>#' uscita/legature/index.html; rm uscita/legature/index.html.bak
echo "Pagina pronta in uscita/legature"
