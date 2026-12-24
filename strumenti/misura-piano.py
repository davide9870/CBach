#!/usr/bin/env python3
# Scrive web/ascolto/campioni.js: per ogni campione di pianoforte l'altezza, lo
# scarto dall'accordatura temperata e il punto in cui comincia il suono.
#   python3 strumenti/misura-piano.py esterni/suoni/piano     (servono ffmpeg e numpy)
import glob, os, re, subprocess, sys
import numpy as np
SR = 48000; SEMI = {'C': 0, 'Ds': 3, 'Fs': 6, 'A': 9}
righe = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*v8.ogg'))):
    n = re.search(r'([A-G]s?)(\d)v8', os.path.basename(f)); cents = (SEMI[n[1]] + 12 * (int(n[2]) + 1)) * 100
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4')
    inizio = np.argmax(np.abs(a) > np.abs(a).max() * .02) / SR
    f0 = 440 * 2 ** ((cents - 6900) / 1200); N = 1 << 20
    x = a[int((inizio + .05) * SR):][:int(SR * (2 if cents < 9600 else .5 if cents < 10800 else .1))]
    X = np.abs(np.fft.rfft(x * np.hanning(len(x)), N)); trovati = []
    for h in (1, 2):   # nel registro grave la fondamentale è debole: si guarda il secondo parziale
        lo, hi = (int(f0 * h * 2 ** (c / 1200) * N / SR) for c in (-130, 130)); i = lo + int(np.argmax(X[lo:hi]))
        trovati.append((1200 * np.log2(i * SR / N / f0 / h), X[i]))
    scarto = trovati[0][0] if trovati[0][1] * 3 > trovati[1][1] else trovati[1][0]
    righe.append((cents, os.path.basename(f), scarto, inizio))
righe.sort()
dove = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../web/ascolto/campioni.js')
with open(dove, 'w') as d:
    d.write('// Scritto da strumenti/misura-piano.py: non modificare a mano.\n// [cents, file, scarto in cents dall\'altezza temperata, secondi di silenzio prima dell\'attacco]\nexport const CAMPIONI = [\n')
    for c, f, s, i in righe: d.write(f'  [{c}, "{f}", {s:.1f}, {i:.4f}],\n')
    d.write('];\n')
