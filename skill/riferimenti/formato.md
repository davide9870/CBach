# Formato degli llll di bach

Gli esempi di questa pagina sono eseguiti dalle prove (`prove/skill.mjs`): se bach li rifiutasse, la prova fallirebbe. Un llll è una lista di liste fra parentesi quadre. Un testo con spazi va fra virgolette.

## Roll

`roll`, poi le parti dell'intestazione che servono, poi una lista per ogni voce. Tempi in millisecondi, altezze in midicent (6000 = Do centrale), velocity 1–127.

- Voce: `[accordo accordo …]`
- Accordo: `[onset nota nota …]`
- Nota: `[cents durata velocity]`, più `[breakpoints …]` e `[slots …]` se ci sono

```roll
roll [clefs G F] [voicenames alta bassa]
[ [0. [6000. 900. 100]] [1000. [6400. 900. 100] [6700. 900. 80]] ]
[ [0. [4800. 1900. 90]] ]
```

**Glissando** (`breakpoints`): punti `[posizione scarto curva]`. La posizione va da 0 a 1 sulla durata, lo scarto è in cents dall'altezza della nota, la curva da -1 a 1. Il primo punto è sempre `[0. 0. 0.]`, l'ultimo ha posizione 1.

```roll
roll [ [0. [6000. 1400. 100 [breakpoints [0. 0. 0.] [0.5 -500. 0.6] [1. 700. 0.]]]] ]
```

**Slot** (`slots`): `[numero contenuto]`. Quelli di partenza:

| Slot | Tipo | Contenuto |
|---|---|---|
| 1 | function, 0–127 | punti `[x y curva]`, x da 0 a 1 |
| 2 | function, 0–1 | come sopra |
| 3, 4 | intlist, floatlist | numeri |
| 5, 6 | int, float | un numero |
| 7 | text | un testo |
| 20 | dynamics | dinamiche |
| 21 | testo cantato | un testo |
| 22 | articolazioni | `stacc`, `acc`, `port`, `ferm`, `tr` … |
| 23 | testa della nota | nome |
| 24 | annotazione | un testo |

```roll
roll [ [0. [6000. 1400. 100 [slots [1 [0. 0. 0.] [0.25 127. 0.] [1. 0. 0.]] [5 42] [7 "due parole"] [21 su] [22 stacc]]]] ]
```

**Marker**: `[onset nome ruolo]`, nell'intestazione.

```roll
roll [markers [0. inizio none] [2000. "seconda parte" none]] [ [0. [6000. 900. 100]] ]
```

## Score

`score`, intestazione, poi una lista per voce. Durate in frazioni di intero.

- Voce: `[misura misura …]`
- Misura: `[[metro tempi] accordo accordo …]`; metro `[4 4]`; tempi `[[1/4 60]]`, o `[]` se non cambiano
- Accordo: `[durata nota nota …]`; una pausa ha durata negativa e nessuna nota
- Nota: `[cents velocity legatura]`; legatura 1 lega alla nota seguente

```score
score [clefs G]
[ [[[4 4] [[1/4 60]]] [1/4 [6000. 100]] [1/8 [6200. 100]] [-1/8] [1/2 [6400. 100 1]]]
  [[[3 4] []] [1/4 [6400. 100]] [1/2 [6500. 100] [6900. 100]]] ]
```

**Gruppi**: una lista in più intorno agli accordi; le terzine sono ottavi da 1/12, le quintine di sedicesimi 1/20. I gruppi si possono annidare.

```score
score [ [[[2 4] [[1/4 60]]] [[1/12 [6000. 100]] [1/12 [6200. 100]] [1/12 [6400. 100]]] [[1/20 [6500. 100]] [1/20 [6700. 100]] [1/20 [6900. 100]] [1/20 [7100. 100]] [1/20 [7200. 100]]]] ]
```

**Acciaccature** `[g accordo …]`, **dinamiche** (slot 20) e **articolazioni** (slot 22):

```score
score [ [[[4 4] [[1/4 66]]] [1/4 [6700. 60 0 [slots [20 [auto p <]] [22 stacc]]]] [g [1/8 [7000. 80]]] [1/4 [7200. 80 0 [slots [20 [auto f =]]]]] [1/2 [6900. 60]]] ]
```

**Metri composti** `[[2 2 3] 8]`; **accelerando**: 1 come quarto valore del tempo di partenza, che arriva al tempo scritto dopo.

```score
score [ [[[[2 2 3] 8] [[1/4 90 0 1]]] [1/4 [5500. 100]] [1/4 [5300. 100]] [3/8 [5200. 100]]] [[[3 4] [[1/4 120]]] [3/4 [4800. 100]]] ]
```

## Microtoni

Scrivi sempre l'altezza esatta in cents. Perché si veda, `tonedivision` va a 4 (quarti) o 8 (ottavi) prima di aprire il brano: `-a tonedivision=8`, o il messaggio `tonedivision 8`.

## Modificare con i messaggi

Si seleziona, si cambia, si deseleziona. Voci, accordi e note si contano da 1; i numeri negativi partono dalla fine.

```messaggi roll
addchord 1 [0. [6000. 500. 100]]
addchord 1 [1000. [6400. 500. 100] [6700. 500. 90]]
sel note 1 2 1
cents = cents + 50
setslot [7 "prova"]
unsel all
sel note if cents > 6600
delete
unsel all
sel chord 1 1
onset = onset + 250
duration 800
velocity 60
unsel all
addmarker 2000. "seconda parte"
undo
redo
```

Nello score fra voce e accordo c'è la misura: `sel note 1 2 3 1` è voce 1, misura 2, accordo 3, nota 1. Uno score nuovo ha già una misura vuota, quindi `appendmeasure` aggiunge la seconda.

```messaggi score
appendmeasure 1 [[[4 4] [[1/4 60]]] [1/4 [6000. 100]] [1/4 [6200. 100]] [1/2 [6400. 100]]]
addtempo 2 [1/4 90]
sel note 1 2 1 1
cents 6500
unsel all
sel chord 1 2 2
symduration 1/8
unsel all
```
