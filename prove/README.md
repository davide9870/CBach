# Prove

`prove/prova.sh` compila tutto in nativo e in WebAssembly ed esegue i controlli; con `nativo` o `wasm` fa solo quel modo. Finisce con un errore se qualcosa non va.

1. **Compilazione**: tutti i file di `compila/file.txt`.
2. **Collegamento**: nessun nome doppio, e mancano solo funzioni di Max già in elenco (`doc/funzioni-max.txt` e `compila/funzioni-in-piu.txt`).
3. **`librerie.cpp`**: esegue frazioni, FFT, MusicXML, SDIF ed eccezioni con il codice vero di bach.

Servono clang e Node. La prima volta scarica bach, gli header di Max ed Emscripten (300 MB) in `esterni/`.

`prove/motore.sh [nativo|wasm] [cartella kit-max]` prova il motore senza finestra, solo attraverso `ponte/ponte.h`: llll di prova caricati e riscritti, file `.txt` e `.llll`, annulla e ripeti, tutti gli attributi, `play` a tempo. Con la cartella del kit apre gli 8 esempi e controlla che i file salvati siano identici a quelli di Max; se mancano, lo dice.

`prove/disegno.sh` prova il disegno: gli 8 esempi disegnati in Chromium devono coincidere con le immagini di Max, e i segni devono essere uguali in nativo e in WebAssembly. Poi li ridisegna con Bravura. Serve Playwright per Node; le immagini, con il confronto accanto, restano in `uscita/immagini/`.

`prove/pannelli.mjs [cartella per le immagini]` prova i pannelli nella pagina vera, in Chromium, dopo `bash compila/web.sh`: cambia ogni attributo di roll e score dal suo controllo e lo richiede a bach, poi ripristino, messaggi giusti e sbagliati, riferimento. Serve Playwright.
