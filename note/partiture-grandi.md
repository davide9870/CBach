# Partiture grandi

## Stato attuale
30 dicembre 2026: la versione veloce è **nell'editor**, tutte e tre le tappe, ramo `claude/project-thread-3buyhw` (parte da `oye7ud`, commit 12e104d); `main` non cambia. Modifiche a bach solo 03 e 04.
Compilazioni nativa e WebAssembly riuscite; musica e suono uguali in 24 modifiche a caso sul brano vero; scorrimento: stessa vista in movimento e da fermo.
`globalThis.INTERA = true` rimette la consegna intera di prima: serve alle prove di confronto.
Demo con le tre versioni, staccata dal progetto: https://claude.ai/artifact/MWH6K7FxBfQpUS1h4FdWQh

## Errori di prova che c'erano già prima (verificati uguali sulla versione di partenza)
- `prove/gesti/pagina.mjs` 8 righe con errori, `prove/pannelli.mjs` 2; fra quelle dell'editor `armature`, `glissando`, `base-pagina`, e `finale/serie` 18 casi su 102.
- `base-pagina`: lo scorrimento dopo Cmd Z ora torna giusto; la prova si ferma più avanti, sulla selezione persa dopo Cmd Z (persa anche prima).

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
- 30 dicembre, difetti visti da Davide e corretti: lo zoom con Cmd e rotella non aggiornava le posizioni ricordate (strisce, dinamiche fuori posto); fra un'immagine e l'altra, da fermi, si vedeva bach in un altro punto senza segni né linea dei righi; immagini a nitidezza ridotta (tolte); griglia ricordata con la larghezza sbagliata; `legend` di bach (Cents) finiva nelle immagini. Dopo la correzione, 15 strumenti: movimento e fermo differiscono di meno di un punto. Scatola di bach 7 punti più larga della tela (se no margine bianco da fermi); altezza delle tecniche legate ricordata per fila.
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
Mac e trackpad con la versione dentro l'editor, trascinamento con il mouse, modifiche a bach compilate per Max, altri brani veri grandi, sessioni lunghe.

## Prossimo passo
Prova di Davide sul Mac; unione con gli altri rami dell'editor (anticollisione `zk6rd3`, funzioni mancanti `tcy1sh`); solo dopo `main`.
