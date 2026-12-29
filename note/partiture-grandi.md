# Partiture grandi

## Stato attuale
Indagine conclusa (29 dicembre 2026), nessun codice cambiato. Aspetta la scelta di Davide.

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
Brano vero, Mac, altro rigo, chiavi a metà brano, 8va, armature, legature di portamento, due voci sul rigo, acciaccature.

## Prossimo passo
Dopo il sì di Davide: A, con prove che confrontano consegna parziale e intera. Gli script delle misure sono fra i file del progetto, cartella `partiture-grandi/`.
