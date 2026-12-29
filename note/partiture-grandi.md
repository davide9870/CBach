# Partiture grandi

## Stato attuale
29 dicembre 2026: indagine e prova di velocità concluse. Il codice del repository non è cambiato: le due versioni di prova stanno in una copia a parte, le differenze fra i file del progetto (`partiture-grandi/prova-velocita/`). Aspetta la scelta di Davide.

## Prova di velocità (brano vero, 46 righi × 57 misure, Chromium del contenitore)
Tempo in cui la pagina è occupata, mediana di 4 gesti per versione (annulla: 8), in secondi: oggi / versione 1 (solo editor) / versione 2 (editor e bach).
- altezza di una nota 1,97 / 1,03 / 1,02; dinamica 1,87 / 1,00 / 1,01; articolazione 1,56 / 0,93 / 0,95
- scrivere note (`overtype`) 2,10 / 1,35 / 0,97; annulla 1,28 / 1,16 / 1,07; apertura circa 10 in tutte
- 27 modifiche a caso per versione: musica, suono, annulla e ripeti uguali alla consegna intera. Le 4 cancellazioni passano dalla consegna intera: la prima dopo l'apertura riscrive le velocity di molte misure (dinamiche automatiche), come oggi; le seguenti cambiano una misura sola.
- Con la versione 1, dopo l'annulla una misura si allarga o si stringe di circa 15 px (22 casi su 27); con la 2 in 1 caso, con la consegna intera di oggi in 3.
- 29 file di prove dell'editor: stessi esiti di oggi. `finale/serie.mjs` fermata a 270 s in tutte e due.

## Che cosa si è trovato
- bach ricalcola già solo le misure segnate «da rifare» (`perform_analysis_and_change`, `score_api.c`). I messaggi su note, accordi, slot e durate segnano solo la misura toccata.
- È l'editor a far rifare tutto: `base.azione` (`web/editor/base.js`) consegna ogni volta l'intero «score …», e `set_score_from_llll` segna tutto.
- 46 righi × 57 misure inventate, motore WebAssembly: consegna intera circa 400 ms; cents 12, slot 10, delete 16 (con il disegno); `copy` + `paste replace` di una misura 20; annulla di una misura 100; `overtype` 360 (12 con un solo rigo).
- `paste replace` sulle misure scelte dà la stessa musica e le stesse posizioni della modifica diretta (206 casi a caso, 6 con legature e metro); cambia solo l'etichetta `leveltype`.

## Proposta
1. A: consegnare solo le misure cambiate; brano intero se cambiano metro, tempo, numero di misure, voci, slot o marker.
2. B: rileggere solo quelle misure; spazi solo nella zona toccata o visibile.
3. C: apertura con attributi e assestamenti raggruppati.
4. D (modifica a bach, solo se serve): ricalcolo locale in `score_new_undo_redo` e in `overtype`.

## Attenzione
- `paste replace` usa gli appunti di bach: salvarli e rimetterli, o fare la sostituzione dal ponte.
- Chiavi a metà brano, 8va, armature e altro rigo traducono tutto il brano: confrontare le misure dopo la traduzione.
- L'annulla di molte misure segna tutto il brano una volta per misura: oltre una soglia, consegna intera.
- B tocca `spazio.js`: aspettare il thread delle regole anticollisione.

## Non provato
Mac, trascinamento con il mouse sul brano vero, soluzioni B e C, modifica a bach compilata per Max.

## Prossimo passo
Dopo il sì di Davide: portare la versione scelta sul ramo dell'editor, poi B (circa 1 s per gesto è ancora rilettura e disegno della pagina) e C.
