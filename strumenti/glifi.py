#!/usr/bin/env python3
"""Scrive web/editor/glifi.js, l'elenco dei segni per le playing techniques.

Uso: strumenti/glifi.py glyphnames.json ranges.json "November for bach.otf"
I due .json sono in github.com/w3c/smufl (ramo gh-pages, metadata). Servono fonttools e brotli.
"""
import json, sys
from pathlib import Path
from fontTools.ttLib import TTFont

WEB = Path(__file__).resolve().parent.parent / 'web'
nomi, gruppi = (json.loads(Path(f).read_text(encoding='utf-8')) for f in sys.argv[1:3])
bravura, november = TTFont(WEB / 'font/Bravura.woff2').getBestCmap(), TTFont(sys.argv[3]).getBestCmap()
codice = lambda x: int(nomi[x]['codepoint'][2:], 16)

# I gruppi più utili per una tecnica vengono prima; gli altri in ordine alfabetico.
PRIMA = ['stringTechniques', 'windTechniques', 'brassTechniques', 'pluckedTechniques', 'percussionPlayingTechniquePictograms',
         'vocalTechniques', 'keyboardTechniques', 'harpTechniques', 'articulation', 'articulationSupplement', 'holdsAndPauses',
         'tremolos', 'commonOrnaments', 'guitar', 'handbells', 'beatersPictograms', 'electronicMusicPictograms',
         'arrowsAndArrowheads', 'fingering', 'chopNotation', 'accordion', 'techniquesNoteheads', 'noteheads', 'miscellaneousSymbols']
righe = []
for k in PRIMA + sorted((k for k in gruppi if k not in PRIMA), key=lambda k: gruppi[k]['description'].lower()):
    segni = sorted((codice(x), nomi[x]['description'].replace(';', ',')) for x in gruppi[k]['glyphs'] if x in nomi and codice(x) in bravura)
    parti, prima = [], None
    for c, nome in segni:
        assert not set('|`\\$') & set(nome), nome
        parti.append(('' if prima is not None and c == prima + 1 else f'{c:X}|') + nome); prima = c
    if parti: righe.append("  ['%s', `%s`],\n" % (gruppi[k]['description'].replace("'", "\\'"), ';'.join(parti)))
suoi = json.dumps(''.join(chr(c) for c in sorted(november) if c > 0x20 and c != 0xa0))

(WEB / 'editor/glifi.js').write_text('''// glifi.js — i segni che si possono scegliere per una playing technique. Scritto da strumenti/glifi.py: non si cambia a mano.
// Bravura: gruppi, nomi e codici sono quelli di SMuFL (github.com/w3c/smufl); prima i gruppi più utili qui.
// Ogni gruppo è [nome, 'codice|nome;nome;…']: un nome senza codice ha quello dopo il precedente.
const GRUPPI = [
''' + ''.join(righe) + '''];
// November for bach non segue SMuFL e non dà nomi: si vedono solo i segni.
const NOVEMBER = ''' + suoi + ''';

const bravura = GRUPPI.map(([nome, testo]) => {
  let c = 0;
  return { nome, segni: testo.split(';').map((x) => { const [a, b] = x.split('|'); c = b ? parseInt(a, 16) : c + 1; return { codice: c, nome: b ?? a }; }) };
});
const esadecimale = (c) => `U+${c.toString(16).toUpperCase().padStart(4, '0')}`;
export const GLIFI = {
  Bravura: bravura,
  'November for bach': [{ nome: 'All symbols', segni: [...NOVEMBER].map((x) => ({ codice: x.codePointAt(0), nome: esadecimale(x.codePointAt(0)) })) }],
};
''', encoding='utf-8')
