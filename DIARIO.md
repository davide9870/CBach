# Diario

## 24 dicembre 2026 — prima del Filo 0
- Fatto: script di compilazione, elenco delle funzioni di Max, mappa degli shortcut.
- Provato da zero: 67 file su 69 compilati, in nativo (Linux) e in WebAssembly.
- Non provato: collegamento, esecuzione, disegno, shortcut nel browser.
- Modifica a bach n. 1: tolte due dichiarazioni in `bach_threads.h`, scritte per il compilatore di Windows e incompatibili con clang.
- Prossimo passo: Filo 0.

## 24 dicembre 2026 — interfaccia e legature
- Fatto: bozza dell'interfaccia in inglese (`doc/interfaccia/`), script che estrae messaggi e attributi, istruzioni e sintesi.
- Deciso: legatura con prolungamento della nota fuori dal roll; nuovo Filo 2D per i pannelli.
- Provato: lo script di estrazione; nella bozza i pannelli e alcuni messaggi, con dati veri ma senza bach.
- Prossimo passo: Filo 0.

## 24 dicembre 2026 — Filo 0, base (ramo `filo-0`)
**Fatto**
- I file del progetto sono su `main`; `ponte/ponte.h` ha la prima versione dei comandi del ponte.
- Si compilano tutti i file, 112 su 112, in nativo e in WebAssembly: i 69 di prima, l'oggetto `bach`, MusicXML, FFT e SDIF. Nessuna nuova modifica a bach.
- Gli ultimi due file (`llll_files.c`, `bach_codableobj.cpp`) usano il ramo scritto per Mac, attivato da fuori con `compila/piattaforma.h`. Vale anche per `score_files.cpp`, che senza un ramo saltava in silenzio i file `.mxl` e il PDF di LilyPond. I comandi di sistema del Mac non si eseguono: si segnalano con il loro nome. Aprire un `.mxl` compresso quindi non funziona ancora; il MusicXML normale non passa di lì.
- Prove automatiche: `prove/prova.sh`.

**Scelte tecniche (si possono cambiare)**
- WebAssembly con Emscripten 7.0.5 al posto di wasi-sdk: gestisce eccezioni e `setjmp`, che in bach servono. L'opzione `MEMORY64=2` tiene numeri e puntatori a 64 bit nel codice, come su Mac, e produce un file adatto ai browser a 32 bit. Emscripten avvisa che potrebbe toglierla in futuro: per questo la versione è fissata.
- `EMULATE_FUNCTION_POINTER_CASTS`: Max chiama i metodi con argomenti diversi da quelli dichiarati, e senza questa opzione WebAssembly si ferma. Provato in un programma piccolo, con e senza.
- Roll, score e `bach` in Max sono tre file separati e ripetono 9 nomi. Qui stanno in un solo programma, quindi `compila/moduli.h` li distingue: gli avvii diventano `bach_ext_main`, `roll_ext_main`, `score_ext_main`.
- Corretti i numeri di versione passati a bach: 0.8.3.0 e, per gli llll, 0.8.0.0. Prima erano 0.8 e 1.

**Da sapere**
- Le funzioni di Max da scrivere sono 299: le 271 dell'elenco più le 28 di `compila/funzioni-in-piu.txt`.
- In Linux esiste già una funzione `error`, diversa da quella di Max: se manca nel finto Max, il programma si collega lo stesso ma usa quella sbagliata.
- `bach_pitch.cpp` chiede memoria a Max prima dell'avvio del programma.
- SDIF serve solo a `bach.readsdif` e `bach.writesdif`: roll e score non lo usano.

**Provato**: compilazione e collegamento nei due modi; frazioni, FFT, lettura e scrittura MusicXML, SDIF, eccezioni, in nativo e in WebAssembly, con Node e con Chromium. Tutto rifatto da una copia pulita del repository.

**Non provato**: roll, score e l'oggetto `bach` in esecuzione (serve il finto Max, Filo 1); compilazione su Mac.

**Prossimo passo**: unire il ramo a `main` dopo l'approvazione di Davide; poi Filo 1 e kit.
