#!/usr/bin/env python3
# Scrive web/ascolto/sinusoide.js: lo strumento "sinusoide" già compilato nel
# formato binario di SuperCollider (SCgf 2), così non serve sclang.
#   python3 strumenti/sinusoide.py
# In linguaggio SuperCollider sarebbe:
#   SinOsc.ar(EnvGen.ar(f)) * EnvGen.ar(a, doneAction: 2) * Lag.kr(viva, 0.008)
#   -> Pan2 -> OffsetOut
# dove "a" ha tratti lineari e "f" tratti esponenziali, cioè lineari in cents.
import base64, os, struct
TRATTI = 64   # per l'ampiezza e per la frequenza; lo stesso numero sta in suoni.js

parametri = [('out', 0), ('amp', .1), ('pan', 0), ('viva', 1)]
for p, v in (('a', 0), ('f', 440)):
    parametri += [(p + '0', v), (p + 'n', 1)]
    for i in range(TRATTI): parametri += [(f'{p}l{i}', v), (f'{p}t{i}', .01)]
posto = {n: i for i, (n, _) in enumerate(parametri)}
costanti, blocchi = [], []

def k(v):
    if float(v) not in costanti: costanti.append(float(v))
    return (-1, costanti.index(float(v)))
def P(n): return (0, posto[n])
def U(classe, velocita, ingressi, uscite, speciale=0):
    blocchi.append((classe, velocita, ingressi, uscite, speciale)); return len(blocchi) - 1

U('Control', 1, [], [1] * len(parametri))
def inviluppo(p, forma, fine):
    i = [k(1), k(1), k(0), k(1), k(fine), P(p + '0'), P(p + 'n'), k(-99), k(-99)]
    for n in range(TRATTI): i += [P(f'{p}l{n}'), P(f'{p}t{n}'), k(forma), k(0)]
    return U('EnvGen', 2, i, [2])
a, f = inviluppo('a', 1, 2), inviluppo('f', 2, 0)
viva = U('Lag', 1, [P('viva'), k(.008)], [1])
onda = U('SinOsc', 2, [(f, 0), k(0)], [2])
m = U('BinaryOpUGen', 2, [(onda, 0), (a, 0)], [2], 2)
m = U('BinaryOpUGen', 2, [(m, 0), (viva, 0)], [2], 2)
pan = U('Pan2', 2, [(m, 0), P('pan'), P('amp')], [2, 2])
U('OffsetOut', 2, [P('out'), (pan, 0), (pan, 1)], [])

nome = lambda s: bytes([len(s)]) + s.encode()
b = b'SCgf' + struct.pack('>ih', 2, 1) + nome('sinusoide')
b += struct.pack('>i', len(costanti)) + b''.join(struct.pack('>f', c) for c in costanti)
b += struct.pack('>i', len(parametri)) + b''.join(struct.pack('>f', v) for _, v in parametri)
b += struct.pack('>i', len(parametri)) + b''.join(nome(n) + struct.pack('>i', i) for i, (n, _) in enumerate(parametri))
b += struct.pack('>i', len(blocchi))
for classe, velocita, ingressi, uscite, speciale in blocchi:
    b += nome(classe) + struct.pack('>biih', velocita, len(ingressi), len(uscite), speciale)
    b += b''.join(struct.pack('>ii', *x) for x in ingressi) + bytes(uscite)
b += struct.pack('>h', 0)
dove = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../web/ascolto/sinusoide.js')
with open(dove, 'w') as d:
    d.write('// Scritto da strumenti/sinusoide.py: non modificare a mano.\nexport const SINUSOIDE = "' + base64.b64encode(b).decode() + '";\n')
