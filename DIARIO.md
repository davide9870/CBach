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

## 24 dicembre 2026 — Filo 0, kit per Max
- Fatto: cartella `kit-max/` con la patch, lo script `kit.js`, gli 8 esempi e le istruzioni (`kit-max/LEGGIMI.md`).
- Scelte, tutte reversibili: un oggetto per ogni esempio, così un esempio non lascia tracce nel successivo; `vzoom` fisso a 100 invece di `Auto`, perché altrimenti l'immagine dipende dall'altezza dell'oggetto; immagini con `@view line` a 72 dpi.
- Provato: il lettore di llll originale di bach, compilato in nativo su Linux con poche funzioni di Max sostituite, legge tutti gli 8 esempi. Le misure degli score sono piene. `kit.js` gira in un finto Max di prova, con i casi giusti e con quattro guasti. Il conteggio delle note legge 1119 llll veri presi dalle patch di aiuto di bach.
- Non provato: nulla è stato aperto in Max. Restano da vedere la patch, il salvataggio con il percorso completo (lo script prova due modi di scriverlo), l'aspetto degli esempi e il contenuto che bach salva.
- Utile per il Filo 1: per leggere e riscrivere un llll in testo bastano circa quindici funzioni del finto Max (memoria, simboli, stringhe) e l'avvio di `bach_setup`. Le patch in `esterni/bach/help` contengono più di mille roll e score veri, buoni come prove.
- Prossimo passo: Davide esegue il kit e manda la cartella `risultati`.

## 24 dicembre 2026 — Filo 0, risultati del kit in Max
- Fatto: Davide ha eseguito il kit in Max 9.0.3 su Mac, 8 esempi su 8. I file sono in `kit-max/risultati/` e fanno da riferimento per i fili 1 e 2A.
- Provato: note, durate, dinamiche, slot, glissandi, marker, metri, tempi, legature e acciaccature salvati da Max coincidono con gli esempi. `.txt` e `.llll` hanno lo stesso contenuto. Le 8 immagini, guardate una per una, mostrano la notazione attesa.
- Da sapere per i confronti: bach completa i dati quando salva (intestazione intera, `leveltype`, `tupletinfo` per la sestina); quindi si confronta con i file di `risultati/`, non con quelli di `esempi/`. Le note con alterazione scelta a mano tornano come nome (`Fq5`, `Dd6`) e non in midicent. Il marker di due parole appare fra virgolette anche in Max.
- Non coperto dalle immagini: gli slot 2–7 di `roll-3` sono nei dati ma non si vedono, perché sullo sfondo c'è solo lo slot 1.
- Da `rapporto.txt` è stata tolta solo la riga con il percorso della cartella, perché il repository è pubblico.
- Versione di bach nel Max di Davide: la stessa del port, 0.8.3 (lo dice lui; non è scritta nei file).
