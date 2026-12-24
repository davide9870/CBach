#!/usr/bin/env python3
"""Uso: estrai-patch.py <cartella di bach> <cartella di uscita>
Copia i roll e gli score salvati nelle patch di Max, uno per file e senza doppioni,
nello stesso formato di un .llll. Serve alle prove (prove/prototipo/patch.mjs)."""
import glob, json, os, sys

origine, uscita = sys.argv[1:3]
visti, conto = set(), {"roll": 0, "score": 0}


def visita(x):
    if isinstance(x, list):
        for v in x:
            visita(v)
    elif isinstance(x, dict):
        tipo = {"bach.roll": "roll", "bach.score": "score"}.get(x.get("maxclass"))
        nome = f"whole_{tipo}_data_"
        if tipo and nome + "count" in x:
            n = x[nome + "count"]
            n = n[0] if isinstance(n, list) else n
            testo = json.dumps({"data_count": [n], **{f"data_{i:010d}": x[f"{nome}{i:010d}"] for i in range(n)}})
            if testo not in visti:
                visti.add(testo)
                conto[tipo] += 1
                with open(os.path.join(uscita, f"{tipo}-{conto[tipo]:04d}.txt"), "w") as f:
                    f.write(testo)
        for v in x.values():
            visita(v)


for percorso in sorted(glob.glob(os.path.join(origine, "**", "*.max*"), recursive=True)):
    try:
        with open(percorso, encoding="utf-8", errors="replace") as f:
            visita(json.load(f))
    except json.JSONDecodeError:
        pass  # non è una patch in JSON
print(conto)
