#!/usr/bin/env python3
"""Uso: strumenti/crea-metriche.py > finto-max/metriche.inc

Larghezze e altezze dei font che bach usa di suo, in millesimi del corpo.
Arial e Times New Roman si leggono da Liberation, che ha le stesse larghezze.
Serve fonttools (pip install fonttools)."""
import os, sys
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(__file__), "..")
L = "/usr/share/fonts/truetype/liberation/Liberation"
FONT = [("Arial", i, f"{L}Sans-{s}.ttf") for i, s in enumerate(["Regular", "Bold", "Italic", "BoldItalic"])]
FONT += [("Times New Roman", i, f"{L}Serif-{s}.ttf") for i, s in enumerate(["Regular", "Bold", "Italic", "BoldItalic"])]
FONT += [("November for bach", 0, f"{R}/esterni/bach/fonts/November for bach.otf")]
FONT += [("Bravura", 0, f"{R}/web/font/Bravura.woff2")]
print("// Creato da strumenti/crea-metriche.py: non si modifica a mano.")
voci = []
for k, (nome, stile, file) in enumerate(FONT):
    if not os.path.exists(file): print("manca", file, file=sys.stderr); continue
    f = TTFont(file); u = 1000 / f["head"].unitsPerEm; h = f["hmtx"]; c = f.getBestCmap()
    if nome in ("Arial", "Times New Roman"): c = {k: v for k, v in c.items() if k < 0x250 or 0x2010 <= k < 0x2040}
    cc = sorted(c)
    print(f"static const int COD{k}[] = {{{','.join(map(str, cc))}}};")
    print(f"static const short LAR{k}[] = {{{','.join(str(round(h[c[x]][0] * u)) for x in cc)}}};")
    voci.append(f'    {{"{nome}", {stile}, {f["hhea"].ascent * u / 1000:.4f}, {-f["hhea"].descent * u / 1000:.4f}, COD{k}, LAR{k}, {len(cc)}}},')
print("static const Metrica METRICHE[] = {", *voci, "};", sep="\n")
