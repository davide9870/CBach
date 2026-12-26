#!/bin/bash
# Uso: compila/skill.sh     (dopo compila/web.sh)
# Mette la cartella intera della skill in uscita/cbach/ e in uno zip accanto.
set -e
cd "$(dirname "$0")/.."; N=cbach; D=uscita/$N
[ -f uscita/web/motore-wasm.wasm ] || { echo "Prima: compila/web.sh"; exit 1; }
rm -rf "$D" "$D.zip"; cp -R skill "$D"; cp -R uscita/web "$D/app"; cp esterni/bach/License.txt "$D/licenza-bach.txt"; cp -R modifiche-bach "$D/"; cp CHANGELOG.md "$D/REGISTRO.md"
node compila/riferimento-skill.mjs "$D"
(cd uscita && zip -qr -X "$N.zip" "$N")
echo "Pronta: $D ($(find "$D" -type f | wc -l) file, $(du -m "$D.zip" | cut -f1) MB compressa)"
