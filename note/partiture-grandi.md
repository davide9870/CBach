# Partiture grandi

## Stato attuale
30 dicembre 2026: Davide ha scelto di portare la versione veloce nell'editor, a tappe, su questo ramo; `main` non cambia. **Fatta la tappa 1** (solo le misure cambiate vanno a bach; `ponte/misure.cpp`; modifiche a bach 03 e 04). Restano la 2 (cinque piste e parziale.js) e la 3 (`scorri.js`): differenze pronte, senza righe di prova, in `partiture-grandi/nell-editor/` fra i file del progetto, con script, esiti di riferimento e `passaggio.md`.
`globalThis.INTERA = true` rimette la consegna intera di prima: serve alle prove di confronto.
Demo con le tre versioni, staccata dal progetto: https://claude.ai/artifact/MWH6K7FxBfQpUS1h4FdWQh (la terza ha anche lo scorrimento nuovo).

## Versione 5: cinque piste sopra la versione 2 (secondi, mediana, oggi / versione 2 / versione 5)
- apertura 10,4 / 10,0 / 5,3; nota 1,5-2,1 / 1,0-1,2 / 0,6; dinamica 1,7 / 1,0 / 0,5; articolazione 1,5 / 0,9 / 0,5; `overtype` 2,1 / 1,0 / 0,7; annulla 1,2 / 1,0 / 0,6 (visibile dopo 0,2). Le prime due note dopo l'apertura: 1,0 e 2,0 (si preparano gli score nascosti; oggi 2,7 e 2,5).
- scorrimento, fotogrammi al secondo: orizzontale 8 / 9 / 9; verticale 4-8 / 4-7 / 45; obliquo 4 / 4 / 9. Blocco peggiore in verticale 0,57 / 0,58 / 0,12 s.
- Play: 0,3-0,5 s dopo una modifica, circa 1 s la prima volta (oggi subito).
- 54 modifiche a caso: musica, suono, annulla e ripeti uguali; 29 file di prove con gli stessi esiti di oggi.
- Verticale e obliquo guadagnano perché `refresh` butta solo i disegni (`ponte_ridisegna`) e non ricalcola il brano. In orizzontale ogni fotogramma costa circa 115 ms: 50 i segni della pagina, 33 bach, il resto il browser. Rimedio: lo scorrimento nuovo, qui sotto.
- Trappole: `provando` (base.js) conta sull'intestazione rimasta nello score nascosto, quindi uno score apposta per i testi corti perde slot e marker; `chiavi.js` passa di continuo dal testo vero a quello mostrato, e servono due score.

## Scorrimento nuovo sopra la versione 5 (`scorri.js`, nessun cambio a bach)
- Si tengono fino a 6 immagini già pronte (bach e segni insieme) e mentre si scorre si copiano sulla tela; la colonna di nomi e chiavi resta ferma; fermi da 0,14 s si rifà il disegno vero.
- Brano vero, fotogrammi al secondo, oggi / scorrimento nuovo: orizzontale 8 / 40-50, verticale 9 / circa 48, obliquo 4 / 18-25. Blocco peggiore: oggi fino a 0,6 s, ora 0,13-0,27.
- Seconda versione (demo aggiornata il 29 dicembre, sera), brano vero, prova automatica della demo: orizzontale 54, verticale 53, obliquo 47 fotogrammi al secondo, blocco peggiore circa 0,12 s. Sul brano d'esempio l'obliquo passa da 24 a 46 e il blocco peggiore da 0,20 a 0,12 s.
- Immagini larghe 1,8 volte la vista e alte fino a 2,4, preparate in anticipo e a riposo: rimpicciolirle non serve, perché il costo quasi non dipende dalla grandezza.
- Trappole: dopo un cambio di larghezza bach conta la posizione con quella vecchia finché non disegna, e al primo disegno lascia fuori le note del tratto nuovo. Serve un disegno a vuoto (6-10 ms).
- Nota lenta (prima modifica dopo l'apertura, 0,5 s in più): `voicespacing` ritoccato dalla pagina faceva ricaricare tutta la copia nascosta; ora si copia l'attributo.
- Prova di Davide sul Mac (30 dicembre), oggi / nuova: apertura 1,9 / 0,59 s; nota 0,78 / 0,14; annulla 0,41 / 0,18; fotogrammi al secondo orizzontale 29 / 114, verticale 14 / 116, obliquo 11 / 98; blocco peggiore nuovo 0,06 s.
- Se un'immagine costa più di 90 ms, muovendosi è un po' meno nitida; da fermi è uguale.
- 24 modifiche a caso con musica e suono uguali; prove dell'editor con gli stessi esiti di oggi (`finale/serie` fermata a 270 s in tutte e due).
- Trappola: una modifica che non cambia nulla non crea un passo, e l'annulla dopo toglie quello prima (anche il caricamento).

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

## Attenzione
- `paste replace` usa gli appunti di bach: salvarli e rimetterli, o fare la sostituzione dal ponte.
- Chiavi a metà brano, 8va, armature e altro rigo traducono tutto il brano: confrontare le misure dopo la traduzione.
- L'annulla di molte misure segna tutto il brano una volta per misura: oltre una soglia, consegna intera.
- B tocca `spazio.js`: aspettare il thread delle regole anticollisione.

## Non provato
Mac e trackpad (qui il disegno è senza scheda grafica), trascinamento con il mouse, modifica a bach compilata per Max, altri brani veri grandi, sessioni lunghe.

## Prossimo passo
Tappa 2, poi tappa 3, prova completa; unione con gli altri rami dell'editor; prova di Davide sul Mac; solo dopo `main`.
