# Uso: python3 kit-max/strumenti/crea-patch.py
# Scrive kit-max/kit.maxpat: un pulsante, una riga di stato e un oggetto per ogni esempio.
import json, os

QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPAZIO = 14 * 3  # altezza di un rigo in bach (14 passi da 3 pixel) con zoom 100

# nome, attributi diversi dal valore iniziale, numero di righi
ESEMPI = [
    ("roll-1-note-semplici", {}, 2),
    ("roll-2-quarti-e-ottavi", {"tonedivision": 8}, 1),
    ("roll-3-slot-glissandi-curve", {"tonedivision": 4, "bgslots": [1]}, 1),
    ("roll-4-marker-e-voci", {}, 3),
    ("score-1-metri", {}, 1),
    ("score-2-gruppi-e-travature", {}, 1),
    ("score-3-tempi-diversi", {}, 2),
    ("score-4-legature-e-segni", {}, 1),
]

boxes, lines = [], []


def box(**campi):
    campi["id"] = "obj-%d" % (len(boxes) + 1)
    boxes.append({"box": campi})
    return campi["id"]


def filo(da, uscita, a, ingresso):
    lines.append({"patchline": {"source": [da, uscita], "destination": [a, ingresso]}})


box(maxclass="comment", text="bach kit: click Run kit once, then wait for DONE.", fontsize=14.0,
    numinlets=1, numoutlets=0, patching_rect=[20.0, 15.0, 500.0, 22.0])
pulsante = box(maxclass="textbutton", text="Run kit", fontsize=16.0, numinlets=1, numoutlets=3,
               outlettype=["", "", "int"], parameter_enable=0, patching_rect=[20.0, 45.0, 140.0, 36.0])
script = box(maxclass="newobj", text="js kit.js", numinlets=1, numoutlets=1, outlettype=[""],
             patching_rect=[180.0, 52.0, 70.0, 22.0])
stato = box(maxclass="message", text="Ready", numinlets=2, numoutlets=1, outlettype=[""],
            patching_rect=[270.0, 52.0, 650.0, 22.0])
filo(pulsante, 0, script, 0)
filo(script, 0, stato, 0)

y = 100.0
for nome, attributi, righi in ESEMPI:
    tipo = nome.split("-")[0]
    altezza = float(SPAZIO * (righi + 1) + 40)
    box(maxclass="comment", text=nome, numinlets=1, numoutlets=0, patching_rect=[20.0, y, 400.0, 20.0])
    campi = {
        "maxclass": "bach." + tipo,
        "varname": nome,
        "numinlets": 6 if tipo == "roll" else 7,
        "numoutlets": 8 if tipo == "roll" else 9,
        "patching_rect": [20.0, y + 22.0, 900.0, altezza],
        "vzoom": 100.0,
        "zoom": 100.0,
        "embed": 0,
    }
    campi["outlettype"] = [""] * (campi["numoutlets"] - 1) + ["bang"]
    campi.update(attributi)
    box(**campi)
    y += altezza + 34.0

patch = {"patcher": {
    "fileversion": 1,
    "appversion": {"major": 8, "minor": 3, "revision": 2, "architecture": "x64", "modernui": 1},
    "classnamespace": "box",
    "rect": [60.0, 80.0, 960.0, 800.0],
    "openinpresentation": 0,
    "default_fontsize": 12.0,
    "default_fontface": 0,
    "default_fontname": "Arial",
    "boxes": boxes,
    "lines": lines,
}}
with open(os.path.join(QUI, "kit.maxpat"), "w", encoding="utf-8") as f:
    json.dump(patch, f, indent=1, ensure_ascii=False)
    f.write("\n")
