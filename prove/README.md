# Prove

`prove/prova.sh` compila tutto in nativo e in WebAssembly ed esegue i controlli; con `nativo` o `wasm` fa solo quel modo. Finisce con un errore se qualcosa non va.

1. **Compilazione**: tutti i file di `compila/file.txt`.
2. **Collegamento**: nessun nome doppio, e mancano solo funzioni di Max già in elenco (`doc/funzioni-max.txt` e `compila/funzioni-in-piu.txt`).
3. **`librerie.cpp`**: esegue frazioni, FFT, MusicXML, SDIF ed eccezioni con il codice vero di bach.

Servono clang e Node. La prima volta scarica bach, gli header di Max ed Emscripten (300 MB) in `esterni/`.

`prove/motore.sh [nativo|wasm] [cartella kit-max]` prova il motore senza finestra, solo attraverso `ponte/ponte.h`: llll di prova caricati e riscritti, file `.txt` e `.llll`, annulla e ripeti, tutti gli attributi, `play` a tempo. Con la cartella del kit apre gli 8 esempi e controlla che i file salvati siano identici a quelli di Max; se mancano, lo dice.

`prove/disegno.sh` prova il disegno: gli 8 esempi disegnati in Chromium devono coincidere con le immagini di Max, e i segni devono essere uguali in nativo e in WebAssembly. Poi li ridisegna con Bravura. Serve Playwright per Node; le immagini, con il confronto accanto, restano in `uscita/immagini/`.

`prove/ascolto.sh` prova l'ascolto. Prima i comandi del ponte, in nativo. Poi il suono vero: la pagina suona in Chromium, il suono viene registrato e misurato, e i valori attesi si calcolano dagli llll. Con `node prove/ascolto/prova.mjs loop` si esegue solo una prova. Va eseguita da sola: con altri browser al lavoro qualche nota può arrivare tardi. Serve Playwright per Node.

`prove/ascolto/pagina.sh` prepara in `uscita/ascolta` la pagina per ascoltare a mano gli esempi del kit.

`prove/gesti.sh [nativo|wasm]` prova mouse e tastiera: 204 prove scritte in `prove/gesti/*.txt`, che coprono le righe di `doc/SHORTCUT.md` dalla sezione 2 alla 6. Ogni prova fa un gesto e controlla i dati. Gli esiti sono in `prove/gesti/esiti.md`.

`node prove/gesti/pagina.mjs` prova gli stessi gesti nella pagina web, con mouse e tastiera di Chromium; prima serve `bash compila/web.sh`.

`prove/gesti/conflitti.html` si apre a mano su un Mac: mostra un tasto alla volta e segna se arriva alla pagina o se lo prende il browser.

`prove/pannelli.mjs [cartella per le immagini]` prova i pannelli nella pagina vera, in Chromium, dopo `bash compila/web.sh`: cambia ogni attributo di roll e score dal suo controllo e lo richiede a bach, poi ripristino, messaggi giusti e sbagliati, riferimento. Serve Playwright.

`node prove/prototipo/giro.mjs` prova il giro completo nella pagina: apri un file di Max, modificalo, ascoltalo, esportalo, riaprilo. `node prove/prototipo/patch.mjs` apre, esporta e riapre i circa 1170 roll e score contenuti nelle patch di bach. Prima serve `bash compila/web.sh`; se i nomi con gli accenti danno errore, si lancia con `LC_ALL=C.UTF-8`.

`prove/prototipo/pagina.sh` prepara in `uscita/prototipo` la pagina da provare a mano, con un roll e uno score già aperti.
