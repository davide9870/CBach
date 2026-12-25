#!/bin/bash
# Uso: prove/prototipo/pagina.sh
# Prepara in uscita/prototipo la pagina vera con un roll e uno score del kit già aperti, per provarla a mano.
set -e
cd "$(dirname "$0")/../.."; bash compila/web.sh
P=uscita/prototipo; rm -rf $P; cp -R uscita/web $P; mkdir $P/esempi
cp kit-max/risultati/{roll-3,score-3}-*.txt $P/esempi/; cp prove/prototipo/inizio.js $P/
sed -i.bak -e 's#<title>bach</title>#<title>Prototipo di roll e score</title>\n<meta name="claude:search" content="Prototype of bach.roll and bach.score in the browser: open a .txt or .llll file saved by Max, edit the notes with mouse and keyboard, play them, copy the llll or export the file back for Max.">#' -e 's#</html>#<script type="module" src="inizio.js"></script>\n</html>#' $P/index.html; rm $P/index.html.bak
echo "Pagina pronta in $P"
