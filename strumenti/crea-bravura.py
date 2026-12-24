#!/usr/bin/env python3
"""Uso: strumenti/crea-bravura.py > finto-max/bravura.inc

Quale segno di Bravura disegnare al posto di ogni segno di «November for bach»,
con le correzioni di posto e di grandezza. bach continua a ragionare con le
misure di November, le uniche che ha complete.
Serve fonttools (pip install fonttools brotli)."""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
R = os.path.join(os.path.dirname(__file__), "..")

class Font:
    def __init__(self, file):
        f = TTFont(file); self.g, self.c, self.u = f.getGlyphSet(), f.getBestCmap(), 4 / f["head"].unitsPerEm
    # Riquadro del segno in spazi di pentagramma (un quarto del corpo), e avanzamento.
    def riquadro(self, k):
        p = BoundsPen(self.g); self.g[self.c[k]].draw(p); return [v * self.u for v in p.bounds]
    def avanza(self, k): return self.g[self.c[k]].width * self.u
N = Font(f"{R}/esterni/bach/fonts/November for bach.otf")
B = Font(f"{R}/web/font/Bravura.woff2")

# Orizzontale: "s" allineati a sinistra, "c" al centro.
# Verticale: "b" stessa linea di base, "c" al centro, "a" in alto, "g" in basso,
#            "i" al centro ma spostati di spazi interi (le pause restano sulle linee).
# Scala: un numero, "l" stessa larghezza, "p" stesso avanzamento.
TESTA = 1.06      # le teste di November sono un poco più grandi del font Bravura
r = []
def metti(modo, scala, coppie):
    for n, b in coppie.items():
        n = ord(n) if isinstance(n, str) else n
        q, p = N.riquadro(n), B.riquadro(b)
        s = {"l": (q[2] - q[0]) / (p[2] - p[0]), "p": N.avanza(n) / B.avanza(b)}.get(scala, scala)
        p = [v * s for v in p]; o, v = modo
        centro = (q[1] + q[3] - p[1] - p[3]) / 2
        dx = q[0] - p[0] if o == "s" else (q[0] + q[2] - p[0] - p[2]) / 2
        dy = {"b": 0, "c": centro, "a": q[3] - p[3], "g": q[1] - p[1], "i": round(centro)}[v]
        r.append((n, b, dx, dy, s))
metti("cb", 1, {48 + i: 0xE080 + i for i in range(10)})                          # cifre dei metri
metti("cb", 1, {"z": 0xE08D, 181: 0xE08B, 182: 0xE08A})                           # più, C tagliata, C
metti("sb", 1, {"A": 0xE050, "?": 0xE062, "B": 0xE05C, "@": 0xE06A})              # chiavi
metti("ci", 1, {67 + i: 0xE4E2 + i for i in range(9)})                            # pause
metti("sa", 1, {"L": 0xE240, "N": 0xE242, "M": 0xE250})                           # codette in su
metti("sg", 1, {"O": 0xE241, "Q": 0xE243, "P": 0xE251})                           # codette in giù
metti("cb", TESTA, {"R": 0xE0A0, "S": 0xE0A2})                                    # teste
metti("sb", TESTA, {"T": 0xE0A3, "U": 0xE0A4})
metti("cc", "l", {"V": 0xE0D9, "W": 0xE0D8, "X": 0xE0A9, "Y": 0xE0B9, "\\": 0xE0B8, "Z": 0xE0BE, "]": 0xE0BD, "[": 0xE0DB, "^": 0xE0DD})
metti("cb", 1, {"a": 0xE264, "b": 0xE278, "c": 0xE281, "e": 0xE271, "f": 0xE260, "h": 0xE270, "i": 0xE280, "k": 0xE273, "l": 0xE261,   # alterazioni:
                "m": 0xE272, "o": 0xE282, "p": 0xE275, "r": 0xE262, "s": 0xE274, "u": 0xE283, "v": 0xE277, "w": 0xE263})               # la scelta è di bach
metti("cc", 1, {33: 0xE4B3, 34: 0xE4B2, 35: 0xE4B1, 36: 0xE4B0, 37: 0xE4B5, 38: 0xE4B4, 39: 0xE4AC, 40: 0xE4AD, 41: 0xE4AE, 42: 0xE4AF,
                44: 0xE614, 45: 0xE4A4, 46: 0xE4A2, 47: 0xE4A0, 58: 0xE220, 59: 0xE221, 60: 0xE222, 61: 0xE223, 62: 0xE612, 95: 0xE4C0, 96: 0xE4C1,
                120: 0xE611, 121: 0xE610, 123: 0xE633, 125: 0xE4A8, 126: 0xE4A9, 161: 0xE630, 162: 0xE631,
                166: 0xE567, 167: 0xE568, 169: 0xE566, 191: 0xE614})              # articolazioni e abbellimenti
metti("cc", "l", {163: 0xE56C, 164: 0xE56D, 165: 0xE56E})                                          # mordenti, più larghi in Bravura
metti("sc", "p", {43: 0xEAA4, 168: 0xEAA4})                                       # linea del trillo, che si ripete
metti("cb", 1, {188: 0xE53E, 189: 0xE53F, 190: 0xE526, 192: 0xE529, 193: 0xE52A, 194: 0xE52B, 195: 0xE520, 196: 0xE52C, 197: 0xE52D, 198: 0xE522,
                199: 0xE52F, 200: 0xE530, 201: 0xE531, 202: 0xE535, 203: 0xE53B, 204: 0xE534, 205: 0xE539, 206: 0xE536})                # dinamiche
# Trilli con alterazione: in Bravura non sono un segno solo.
for n, b in {170: 0xE264, 171: 0xE260, 172: 0xE261, 174: 0xE263, 179: 0xE262}.items():
    tr, al, q = B.riquadro(0xE566), B.riquadro(b), N.riquadro(n); s = .55
    r += [(n, 0xE566, -tr[0], -tr[1], 1), (n, b, q[2] - al[2] * s, 1.4, s)]
print("// Creato da strumenti/crea-bravura.py: non si modifica a mano.")
print("// November, Bravura, spostamento a destra e in su (parti del corpo), grandezza")
print("static const Cambio BRAVURA[] = {")
for n, b, dx, dy, s in sorted(r, key=lambda t: t[0]): print(f"    {{{n}, 0x{b:X}, {dx / 4:.4f}, {dy / 4:.4f}, {s:.4f}}},")
print("};")
